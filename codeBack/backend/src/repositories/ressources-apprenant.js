// US21 : toutes les lectures et écritures MongoDB sont regroupées ici.
const { Formation, Inscription, Quiz } = require('../models');

function filtreAcces(apprenantId, formationId) {
  return {
    apprenantId,
    formationId,
    statut: 'ACTIVE',
    paiements: { $elemMatch: { statut: 'CONFIRME' } },
  };
}

function trouverInscriptionPayee(apprenantId, formationId) {
  return Inscription.findOne(filtreAcces(apprenantId, formationId)).lean();
}

function trouverFormation(formationId) {
  return Formation.findById(formationId).lean();
}

function trouverQuiz(formationId, chapitreId) {
  return Quiz.findOne({ formationId, chapitreId }).select('_id').lean();
}

function filtreInscription(inscription) {
  const filtre = filtreAcces(inscription.apprenantId, inscription.formationId);
  filtre._id = inscription._id;
  return filtre;
}

function ajouterSuiviSiAbsent(inscription, chapitreId, date) {
  const filtre = filtreInscription(inscription);
  // $ne = différent de ; $push = ajouter dans le tableau.
  // MongoDB vérifie la condition au moment d'écrire : pas de doublon entre onglets.
  filtre['chapitresConsultes.chapitreId'] = { $ne: chapitreId };
  const suivi = { chapitreId, dateDerniereConsultation: date, dateTerminaison: null };
  return Inscription.updateOne(filtre, { $push: { chapitresConsultes: suivi } });
}

function marquerTermineSiNecessaire(inscription, chapitreId, date) {
  const filtre = filtreInscription(inscription);
  // $elemMatch cherche la même entrée ; $ désigne le chapitre trouvé.
  // La première date de terminaison est conservée lors des appels suivants.
  filtre.chapitresConsultes = { $elemMatch: { chapitreId, dateTerminaison: null } };
  return Inscription.updateOne(filtre, {
    $set: { 'chapitresConsultes.$.dateTerminaison': date },
  });
}

function actualiserConsultation(inscription, chapitreId, date) {
  const filtre = filtreInscription(inscription);
  filtre['chapitresConsultes.chapitreId'] = chapitreId;
  // $max garde la date la plus récente, même si deux requêtes se croisent.
  return Inscription.findOneAndUpdate(
    filtre,
    { $max: { 'chapitresConsultes.$.dateDerniereConsultation': date } },
    { new: true },
  ).lean();
}

module.exports = {
  trouverInscriptionPayee,
  trouverFormation,
  trouverQuiz,
  ajouterSuiviSiAbsent,
  marquerTermineSiNecessaire,
  actualiserConsultation,
};
