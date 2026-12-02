const { Formation } = require('../models');
const ErreurApi = require('../utils/erreur-api');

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

// optimisticConcurrency : une sauvegarde sur une version périmée lève VersionError.
async function enregistrer(formation) {
  try {
    return await formation.save();
  } catch (err) {
    if (err.name === 'VersionError') {
      throw new ErreurApi(409, 'Formation modifiée ailleurs. Rechargez la page.');
    }
    throw err;
  }
}

module.exports = { lister, trouver, creer, enregistrer };
