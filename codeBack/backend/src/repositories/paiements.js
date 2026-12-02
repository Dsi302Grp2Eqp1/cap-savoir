// US18 : le repository est le seul endroit qui lit ou écrit MongoDB pour les paiements.
const { Formation, Inscription } = require('../models');

function trouverFormationPubliee(formationId) {
  return Formation.findOne({ _id: formationId, statut: 'PUBLIEE' }).lean();
}

// Une inscription par apprenant/formation (index unique). Deux requêtes simultanées
// peuvent provoquer une erreur de doublon (11000) : on relit alors l'inscription créée.
async function obtenirOuCreerInscription(apprenantId, formationId) {
  const requete = () => Inscription.findOneAndUpdate(
    { apprenantId, formationId },
    { $setOnInsert: { dateInscription: new Date(), statut: 'EN_ATTENTE_PAIEMENT',
                      paiements: [], chapitresConsultes: [] } },
    { upsert: true, returnDocument: 'after' }
  );
  try {
    return await requete();
  } catch (err) {
    if (err?.code !== 11000) throw err;
    return requete();
  }
}

// Enregistre un paiement EN_ATTENTE et remet l'inscription en attente de paiement.
function ajouterPaiement(inscriptionId, paiement) {
  return Inscription.updateOne({ _id: inscriptionId }, {
    $set: { statut: 'EN_ATTENTE_PAIEMENT' },
    $push: { paiements: paiement },
  });
}

// Titre de la formation payée, affiché sur la page de résultat du paiement.
function trouverTitreFormation(formationId) {
  return Formation.findById(formationId).select('titre').lean();
}

// Un apprenant ne retrouve que ses propres paiements.
function trouverInscriptionParPaiement(apprenantId, paiementId) {
  return Inscription.findOne({ apprenantId, 'paiements._id': paiementId }).lean();
}

function trouverFormation(formationId) {
  return Formation.findById(formationId).select('titre').lean();
}

// Idempotent : seul un paiement EN_ATTENTE au montant identique est modifié.
function confirmerPaiement({ reference, montant }) {
  return Inscription.updateOne(
    { paiements: { $elemMatch: { referenceTransaction: reference, statut: 'EN_ATTENTE', montant } } },
    { $set: {
      'paiements.$.statut': 'CONFIRME',
      'paiements.$.datePaiement': new Date(),
      statut: 'ACTIVE', // activerAcces() du diagramme
    } }
  );
}

function echouerPaiement({ reference, montant }) {
  return Inscription.updateOne(
    { paiements: { $elemMatch: { referenceTransaction: reference, statut: 'EN_ATTENTE', montant } } },
    { $set: { 'paiements.$.statut': 'ECHOUE' } }
  );
}

module.exports = {
  trouverFormationPubliee,
  obtenirOuCreerInscription,
  ajouterPaiement,
  trouverInscriptionParPaiement,
  trouverFormation,
  confirmerPaiement,
  echouerPaiement,
};
