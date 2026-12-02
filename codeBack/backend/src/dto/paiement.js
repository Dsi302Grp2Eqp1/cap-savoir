// US18 : mapping entre HTTP, DTO et entités.
// Le contrôleur ne transmet jamais req.body / req.params bruts au service :
// il les transforme ici en objets simples, et le service renvoie des DTO.
const { Types } = require('mongoose');

function texte(valeur) {
  return typeof valeur === 'string' ? valeur.trim() : '';
}

// ─── Requête HTTP → DTO d'entrée ─────────────────────────────────────────────

// L'apprenant vient du jeton, jamais du client.
function versDemandeCheckout(req) {
  return {
    apprenantId: String(req.utilisateur._id),
    formationId: texte(req.body?.formationId),
  };
}

function versDemandeStatut(req) {
  return {
    apprenantId: String(req.utilisateur._id),
    paiementId: texte(req.params.paiementId),
  };
}

// Webhook Stripe : le corps reste brut (la signature porte sur les octets exacts),
// mais il voyage dans un objet nommé, et le contenu n'est jamais cru tel quel.
function versDemandeWebhook(req) {
  return {
    corpsBrut: req.body,
    signature: req.headers['stripe-signature'],
  };
}

// ─── DTO / session de la passerelle → entité ─────────────────────────────────

function nouvelIdentifiantPaiement() {
  return new Types.ObjectId();
}

function versNouveauPaiement({ paiementId, montant, session }) {
  return {
    _id: paiementId,
    montant,
    moyen: session.moyen,
    referenceTransaction: session.reference,
    statut: 'EN_ATTENTE',
  };
}

// ─── Entité → DTO de sortie ──────────────────────────────────────────────────

function versCheckoutDto(session, paiement) {
  return { url: session.url, paiementId: String(paiement._id) };
}

// formationId et titre permettent à l'apprenant de revenir sur la formation qu'il vient de payer.
function versStatutDto(paiement, inscription, formation) {
  return {
    paiement: paiement.statut,
    inscription: inscription.statut,
    formationId: String(inscription.formationId),
    titre: formation?.titre ?? '',
  };
}

module.exports = {
  versDemandeCheckout,
  versDemandeStatut,
  versDemandeWebhook,
  nouvelIdentifiantPaiement,
  versNouveauPaiement,
  versCheckoutDto,
  versStatutDto,
};
