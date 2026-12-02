// US19 : le repository est le seul endroit qui lit MongoDB pour le contenu d'une formation.
const { Formation, Inscription } = require('../models');

// L'accès dépend uniquement de cette inscription ACTIVE lue en base.
function trouverInscriptionActive(apprenantId, formationId) {
  return Inscription.findOne({ apprenantId, formationId, statut: 'ACTIVE' }).lean();
}

function trouverFormation(formationId) {
  return Formation.findById(formationId).lean();
}

module.exports = { trouverInscriptionActive, trouverFormation };
