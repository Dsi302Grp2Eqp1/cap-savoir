// US18 : logique métier du paiement. Le service ne parle jamais directement à MongoDB
// (repositories/paiements.js) et ne lit jamais req : il reçoit des objets mappés (dto/paiement.js).
const { isObjectIdOrHexString } = require('mongoose');
const repository = require('../repositories/paiements');
const mapper = require('../dto/paiement');
const passerelle = require('./passerelle');
const ErreurApi = require('../utils/erreur-api');

function verifierIdentifiant(id, champ) {
  if (!isObjectIdOrHexString(id)) throw new ErreurApi(400, `${champ} invalide.`);
}

// POST /checkout : le prix vient de la base, jamais du client.
async function creerCheckout({ apprenantId, formationId }) {
  verifierIdentifiant(formationId, 'formationId');

  const formation = await repository.trouverFormationPubliee(formationId);
  if (!formation) throw new ErreurApi(404, 'Formation introuvable.');
  if (formation.prix === 0) throw new ErreurApi(400, 'Formation gratuite : pas de paiement.');

  const inscription = await repository.obtenirOuCreerInscription(apprenantId, formation._id);
  if (inscription.statut === 'ACTIVE') throw new ErreurApi(409, 'Déjà inscrit et payé.');

  const paiementId = mapper.nouvelIdentifiantPaiement();
  const session = await passerelle.creerSession({
    paiementId: String(paiementId), montant: formation.prix, titre: formation.titre,
  });
  const paiement = mapper.versNouveauPaiement({ paiementId, montant: formation.prix, session });

  await repository.ajouterPaiement(inscription._id, paiement);
  return mapper.versCheckoutDto(session, paiement);
}

// Idempotent : seul un paiement EN_ATTENTE au montant identique est modifié (voir le repository).
async function traiterNotification(reference) {
  const resultat = await passerelle.verifier(reference);
  if (!resultat) throw new ErreurApi(404, 'Paiement inconnu chez la passerelle.');
  // Paiement encore en cours chez la passerelle : rien à faire.
  if (resultat.statut !== 'CONFIRME' && resultat.statut !== 'ECHOUE') return;

  const cible = { reference, montant: resultat.montant };
  if (resultat.statut === 'CONFIRME') await repository.confirmerPaiement(cible);
  else await repository.echouerPaiement(cible);
}

// Webhook : la signature est vérifiée par la passerelle, le corps n'est jamais cru tel quel.
async function traiterWebhook({ corpsBrut, signature }) {
  let reference;
  try {
    reference = passerelle.lireEvenement(corpsBrut, signature);
  } catch {
    throw new ErreurApi(400, 'Signature invalide.');
  }
  if (reference) await traiterNotification(reference); // null : événement ignoré
}

// GET /:paiementId/statut : un apprenant ne voit que ses propres paiements.
async function lireStatut({ apprenantId, paiementId }) {
  verifierIdentifiant(paiementId, 'paiementId');

  const lire = () => repository.trouverInscriptionParPaiement(apprenantId, paiementId);
  const trouver = (insc) =>
    insc.paiements.find((p) => String(p._id) === String(paiementId).toLowerCase());

  let inscription = await lire();
  if (!inscription) throw new ErreurApi(404, 'Paiement introuvable.');
  let paiement = trouver(inscription);

  // Sans webhook (exécution locale), on interroge la passerelle au retour de l'apprenant.
  if (paiement.statut === 'EN_ATTENTE') {
    try {
      await traiterNotification(paiement.referenceTransaction);
      inscription = await lire();
      paiement = trouver(inscription);
    } catch (err) {
      console.error('verification paiement', err.message); // on garde le statut actuel
    }
  }
  const formation = await repository.trouverFormation(inscription.formationId);
  return mapper.versStatutDto(paiement, inscription, formation);
}

module.exports = { creerCheckout, traiterWebhook, lireStatut };
