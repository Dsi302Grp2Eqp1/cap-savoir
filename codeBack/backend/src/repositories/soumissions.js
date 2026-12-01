// US11 : le repository est le seul endroit qui lit ou écrit MongoDB.
const { Formation, Demande, Quiz } = require('../models');

function trouverFormation(formateurId, formationId) {
  return Formation.findOne({ _id: formationId, 'formateur._id': formateurId });
}

function trouverQuiz(formationId) {
  return Quiz.find({ formationId });
}

function reserverBrouillon(formation) {
  const filtre = {
    _id: formation._id,
    'formateur._id': formation.formateur._id,
    statut: 'BROUILLON',
    __v: formation.__v,
  };
  // Compatibilité avec un ancien document sans numéro de version.
  if (formation.__v === undefined) filtre.__v = { $exists: false };
  // $set change le statut ; $inc augmente la version. La version doit encore
  // être celle qui a été vérifiée avant l'envoi (sinon le résultat est null).
  return Formation.findOneAndUpdate(
    filtre,
    { $set: { statut: 'SOUMISE' }, $inc: { __v: 1 } },
    { new: true, runValidators: true },
  );
}

function creerDemande(donnees) {
  return Demande.create(donnees);
}

function rouvrirBrouillon(formation) {
  return Formation.updateOne(
    { _id: formation._id, statut: 'SOUMISE', __v: formation.__v },
    { $set: { statut: 'BROUILLON' }, $inc: { __v: 1 } },
  );
}

module.exports = { trouverFormation, trouverQuiz, reserverBrouillon, creerDemande, rouvrirBrouillon };
