// US30 / US31 / US32 : le repository est le seul endroit qui lit ou écrit MongoDB.
const { Certificat, Formation, Inscription, Quiz, Tentative, Utilisateur } = require('../models');

function trouverInscriptionActive(apprenantId, formationId) {
  return Inscription.findOne({ apprenantId, formationId, statut: 'ACTIVE' }).lean();
}

function trouverFormation(formationId) {
  return Formation.findById(formationId).select('titre chapitres._id chapitres.titre').lean();
}

function trouverQuizFormation(formationId) {
  return Quiz.find({ formationId }).select('_id titre').lean();
}

function trouverQuizValides(apprenantId, quizIds) {
  return Tentative.find({ apprenantId, quizId: { $in: quizIds }, valide: true }).select('quizId').lean();
}

// US30 (délivrance automatique) : retrouver la formation à partir d'un chapitre ou d'un quiz.
async function trouverFormationIdParChapitre(chapitreId) {
  const formation = await Formation.findOne({ 'chapitres._id': chapitreId }).select('_id').lean();
  return formation ? formation._id : null;
}

async function trouverFormationIdParQuiz(quizId) {
  const quiz = await Quiz.findById(quizId).select('formationId').lean();
  return quiz ? quiz.formationId : null;
}

function trouverCertificat(apprenantId, formationId) {
  return Certificat.findOne({ apprenantId, formationId }).lean();
}

function trouverParIdentifiant(identifiantUnique) {
  return Certificat.findOne({ identifiantUnique }).lean();
}

function creerCertificat(donnees) {
  return Certificat.create(donnees);
}

function trouverApprenant(apprenantId) {
  return Utilisateur.findById(apprenantId).select('nom prenom').lean();
}

// « Mes certificats » : tous les certificats de l'apprenant, du plus récent au plus ancien.
// Tri en mémoire : Cosmos DB refuse un tri sur dateDelivrance sans index adapté.
async function listerParApprenant(apprenantId) {
  const certificats = await Certificat.find({ apprenantId })
    .select('identifiantUnique formationId dateDelivrance codeQR')
    .lean();
  return certificats.sort((a, b) => new Date(b.dateDelivrance) - new Date(a.dateDelivrance));
}

// Titres des formations, en une seule requête pour toute la liste.
function trouverFormationsParIds(formationIds) {
  return Formation.find({ _id: { $in: formationIds } }).select('titre').lean();
}

module.exports = {
  trouverInscriptionActive,
  trouverFormation,
  trouverQuizFormation,
  trouverQuizValides,
  trouverFormationIdParChapitre,
  trouverFormationIdParQuiz,
  trouverCertificat,
  trouverParIdentifiant,
  creerCertificat,
  trouverApprenant,
  listerParApprenant,
  trouverFormationsParIds,
};
