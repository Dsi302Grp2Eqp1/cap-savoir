const { Formation } = require('../models');

function lister(formateurId) {
  return Formation.find({ 'formateur._id': formateurId })
    .select('-chapitres')
    .sort({ _id: -1 })
    .limit(100);
}

function trouver(formateurId, formationId) {
  return Formation.findOne({
    _id: formationId,
    'formateur._id': formateurId,
  });
}

function creer(donnees) {
  return Formation.create(donnees);
}

function enregistrer(formation) {
  return formation.save();
}

module.exports = { lister, trouver, creer, enregistrer };
