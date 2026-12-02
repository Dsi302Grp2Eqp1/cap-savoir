const { Formation, Demande } = require('../models');
const formations = require('./formations');

function filtreFormateur(formateurId, statut) {
  const filtre = { 'formateur._id': formateurId };
  if (statut) filtre.statut = statut;
  return filtre;
}

function lister(formateurId, statut, page, limite) {
  return Formation.find(filtreFormateur(formateurId, statut))
    .select('-chapitres')
    .sort({ _id: -1 })
    .skip((page - 1) * limite)
    .limit(limite);
}

function compter(formateurId, statut) {
  return Formation.countDocuments(filtreFormateur(formateurId, statut));
}

function trouverFormation(formateurId, formationId) {
  return Formation.findOne({ _id: formationId, 'formateur._id': formateurId });
}

function trouverModificationEnAttente(formationId) {
  return Demande.exists({
    formationId,
    type: 'VALIDATION',
    typeValidation: 'MODIFICATION',
    statut: 'EN_ATTENTE',
  });
}

function enregistrer(formation) {
  // Même sauvegarde que les autres écrans formateur (contrôle de concurrence __v).
  return formations.enregistrer(formation);
}

module.exports = { lister, compter, trouverFormation, trouverModificationEnAttente, enregistrer };
