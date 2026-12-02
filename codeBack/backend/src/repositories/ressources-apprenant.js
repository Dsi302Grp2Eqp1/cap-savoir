// US21 : toutes les lectures et écritures MongoDB sont regroupées ici.
const { Formation, Inscription, Quiz } = require('../models');

// ACTIVE = paiement confirmé, ou formation gratuite (aucun paiement) : même règle que l'US19.
function filtreAcces(apprenantId, formationId) {
  return {
    apprenantId,
    formationId,
    statut: 'ACTIVE',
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
  // Le filtre contient deux tableaux (paiements, chapitresConsultes) : un « $ » simple
  // viserait la position du paiement et non celle du chapitre. arrayFilters désigne
  // l'élément par son chapitreId. La première date de terminaison est conservée.
  filtre.chapitresConsultes = { $elemMatch: { chapitreId, dateTerminaison: null } };
  return Inscription.updateOne(
    filtre,
    { $set: { 'chapitresConsultes.$[c].dateTerminaison': date } },
    { arrayFilters: [{ 'c.chapitreId': chapitreId, 'c.dateTerminaison': null }] },
  );
}

function actualiserConsultation(inscription, chapitreId, date) {
  const filtre = filtreInscription(inscription);
  filtre['chapitresConsultes.chapitreId'] = chapitreId;
  // $max garde la date la plus récente, même si deux requêtes se croisent.
  // arrayFilters (et non « $ ») : même raison que marquerTermineSiNecessaire.
  return Inscription.findOneAndUpdate(
    filtre,
    { $max: { 'chapitresConsultes.$[c].dateDerniereConsultation': date } },
    { new: true, arrayFilters: [{ 'c.chapitreId': chapitreId }] },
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
