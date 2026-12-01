const { Formation, Demande, Quiz } = require('../models');
const formations = require('./formations');
const ErreurApi = require('../utils/erreur-api');

async function quizComplet(quiz) {
  try {
    await quiz.validate();
  } catch (err) {
    if (err.name === 'ValidationError') return false;
    throw err;
  }
  return quiz.questions.every(question =>
    question.propositions.filter(proposition => proposition.estCorrecte).length === 1);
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
  const quiz = await Quiz.find({ formationId: formation._id });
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
  const formation = await formations.obtenir(utilisateur, formationId);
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
  const version = formation.__v === undefined ? { $exists: false } : formation.__v;
  const soumise = await Formation.findOneAndUpdate(
    { _id: formationId, 'formateur._id': utilisateur._id, statut: 'BROUILLON', __v: version },
    { $set: { statut: 'SOUMISE' }, $inc: { __v: 1 } },
    { new: true, runValidators: true },
  );
  if (!soumise) throw new ErreurApi(409, 'Formation modifiée ailleurs. Rechargez la page avant de soumettre.');

  try {
    const demande = await Demande.create({
      type: 'VALIDATION', typeValidation: 'NOUVELLE_FORMATION',
      formationId: soumise._id, demandeur: soumise.formateur, statut: 'EN_ATTENTE',
    });
    return { formation: soumise, demande };
  } catch (err) {
    // Les deux collections sont écrites séparément.
    // Si la demande échoue, on rouvre uniquement la version qu'on vient de
    // soumettre, sans annuler une éventuelle décision déjà prise par un agent.
    await Formation.updateOne(
      { _id: soumise._id, statut: 'SOUMISE', __v: soumise.__v },
      { $set: { statut: 'BROUILLON' }, $inc: { __v: 1 } },
    );
    throw err;
  }
}

module.exports = { soumettre };
