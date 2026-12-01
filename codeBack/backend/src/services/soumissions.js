const { isObjectIdOrHexString } = require('mongoose');
const repository = require('../repositories/soumissions');
const ErreurApi = require('../utils/erreur-api');

async function quizComplet(quiz) {
  try {
    await quiz.validate();
  } catch (err) {
    if (err.name === 'ValidationError') return false;
    throw err;
  }
  for (const question of quiz.questions) {
    let bonnesReponses = 0;
    for (const proposition of question.propositions) {
      if (proposition.estCorrecte) bonnesReponses++;
    }
    if (bonnesReponses !== 1) return false;
  }
  return true;
}

async function listerManques(formation) {
  const manques = [];
  if (!formation.titre?.trim()) manques.push('Le titre est obligatoire.');
  if (!formation.description?.trim()) manques.push('La description est obligatoire.');
  if (!formation.categories?.length) manques.push('Choisissez au moins une catégorie.');
  if (!Number.isFinite(formation.prix) || formation.prix < 0) manques.push('Le prix doit être positif ou nul.');
  if (!formation.image?.url) manques.push('Ajoutez une image de couverture.');
  if (!formation.chapitres.length) manques.push('Ajoutez au moins un chapitre.');

  // Les quiz de l'équipe sont liés par formationId/chapitreId : quizId dans
  // le chapitre peut être vide, même si le quiz existe bien dans la collection.
  const quiz = await repository.trouverQuiz(formation._id);
  for (const chapitre of formation.chapitres) {
    const evaluation = quiz.find(q => String(q.chapitreId) === String(chapitre._id));
    if (!evaluation) {
      manques.push(`Chapitre « ${chapitre.titre} » : ajoutez un quiz.`);
    } else if (!(await quizComplet(evaluation))) {
      manques.push(`Chapitre « ${chapitre.titre} » : complétez le quiz.`);
    }
  }
  return manques;
}

async function soumettre(utilisateur, formationId) {
  if (!isObjectIdOrHexString(formationId)) {
    throw new ErreurApi(400, 'Identifiant invalide.');
  }
  const formation = await repository.trouverFormation(utilisateur._id, formationId);
  if (!formation) {
    throw new ErreurApi(404, 'Formation introuvable.');
  }
  if (formation.statut !== 'BROUILLON') {
    throw new ErreurApi(409, 'Seule une formation en brouillon peut être soumise.');
  }
  const manques = await listerManques(formation);
  if (manques.length) {
    const erreur = new ErreurApi(400, 'La formation est incomplète. Corrigez les éléments indiqués.');
    erreur.manques = manques;
    throw erreur;
  }

  // Une seule requête réserve le brouillon à la version vérifiée. Une édition
  // ou une autre soumission concurrente fait échouer cette mise à jour.
  const soumise = await repository.reserverBrouillon(formation);
  if (!soumise) throw new ErreurApi(409, 'Formation modifiée ailleurs. Rechargez la page avant de soumettre.');

  try {
    const demande = await repository.creerDemande({
      type: 'VALIDATION', typeValidation: 'NOUVELLE_FORMATION',
      formationId: soumise._id, demandeur: soumise.formateur, statut: 'EN_ATTENTE',
    });
    return { formation: soumise, demande };
  } catch (err) {
    // Les deux collections sont écrites séparément.
    // Si la demande échoue, on rouvre uniquement la version qu'on vient de
    // soumettre, sans annuler une éventuelle décision déjà prise par un agent.
    await repository.rouvrirBrouillon(soumise);
    throw err;
  }
}

module.exports = { soumettre };
