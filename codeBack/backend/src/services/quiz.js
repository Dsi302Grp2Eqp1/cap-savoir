// US22 : création/modification de quiz par un formateur.
// US23 : passage d'un quiz par un apprenant (nouvelle tentative numérotée).
// US24 : correction automatique + enregistrement du score.
// US25 : consultation des corrections et explications.
// US26 : consultation de l'historique des scores.
// US28 : tableau de bord résultats et progression de l'apprenant.
const { isObjectIdOrHexString } = require('mongoose');
const { Quiz, Tentative, Formation, Inscription } = require('../models');
const ErreurApi = require('../utils/erreur-api');

function verifierIdentifiant(id) {
  if (!isObjectIdOrHexString(id)) throw new ErreurApi(400, 'Identifiant invalide.');
}

// ─── US22 ────────────────────────────────────────────────────────────────────

function validerQuestions(questions) {
  if (!Array.isArray(questions) || questions.length < 1) {
    throw new ErreurApi(400, 'Un quiz doit contenir au moins une question.');
  }
  for (const q of questions) {
    if (!q.enonce || typeof q.enonce !== 'string' || !q.enonce.trim()) {
      throw new ErreurApi(400, 'Chaque question doit avoir un énoncé.');
    }
    if (!Number.isFinite(q.points) || q.points < 0) {
      throw new ErreurApi(400, 'Les points doivent être un nombre >= 0.');
    }
    if (!Array.isArray(q.propositions) || q.propositions.length < 2) {
      throw new ErreurApi(400, 'Chaque question doit avoir au moins 2 propositions.');
    }
    const correctes = q.propositions.filter((p) => p.estCorrecte === true);
    if (correctes.length !== 1) {
      throw new ErreurApi(400, 'Chaque question doit avoir exactement une bonne réponse.');
    }
    for (const p of q.propositions) {
      if (!p.texte || typeof p.texte !== 'string' || !p.texte.trim()) {
        throw new ErreurApi(400, 'Chaque proposition doit avoir un texte.');
      }
    }
  }
}

async function creerOuModifierQuiz(utilisateur, formationId, chapitreId, donnees) {
  verifierIdentifiant(formationId);
  verifierIdentifiant(chapitreId);

  // Vérifier que la formation appartient au formateur
  const formation = await Formation.findOne({
    _id: formationId,
    'formateur._id': utilisateur._id,
  });
  if (!formation) throw new ErreurApi(404, 'Formation introuvable.');
  // Comme les chapitres (US09) : une formation soumise ou publiée n'est plus modifiable,
  // sinon le quiz changerait sans nouvelle validation de l'agent (US12/US13).
  if (formation.statut !== 'BROUILLON') {
    throw new ErreurApi(409, 'Seuls les brouillons peuvent être modifiés.');
  }

  const chapitre = formation.chapitres.id(chapitreId);
  if (!chapitre) throw new ErreurApi(404, 'Chapitre introuvable.');

  const titre = (donnees.titre || '').trim();
  if (!titre) throw new ErreurApi(400, 'Titre du quiz requis.');

  const scoreMinimum = Number(donnees.scoreMinimum);
  if (!Number.isFinite(scoreMinimum) || scoreMinimum < 0 || scoreMinimum > 100) {
    throw new ErreurApi(400, 'scoreMinimum doit être entre 0 et 100.');
  }

  validerQuestions(donnees.questions || []);

  const quizExistant = await Quiz.findOne({ chapitreId });

  const payload = {
    formationId,
    chapitreId,
    titre,
    scoreMinimum,
    questions: (donnees.questions || []).map((q) => ({
      enonce: q.enonce.trim(),
      points: q.points,
      explication: (q.explication || '').trim() || undefined,
      propositions: q.propositions.map((p) => ({
        texte: p.texte.trim(),
        estCorrecte: Boolean(p.estCorrecte),
      })),
    })),
  };

  if (quizExistant) {
    Object.assign(quizExistant, payload);
    return quizExistant.save();
  }
  return Quiz.create(payload);
}

async function obtenirQuiz(utilisateur, formationId, chapitreId) {
  verifierIdentifiant(formationId);
  verifierIdentifiant(chapitreId);
  // Le quiz contient les bonnes réponses : seul le formateur propriétaire peut le lire.
  const formation = await Formation.findOne({
    _id: formationId,
    'formateur._id': utilisateur._id,
  });
  if (!formation) throw new ErreurApi(404, 'Formation introuvable.');
  const quiz = await Quiz.findOne({ formationId, chapitreId });
  if (!quiz) throw new ErreurApi(404, 'Aucun quiz pour ce chapitre.');
  return quiz;
}

// ─── US23 : Passer un quiz / US24 : Correction automatique ──────────────────

// US23 : seul un apprenant inscrit (paiement confirmé) peut passer le quiz.
async function verifierInscriptionActive(utilisateur, formationId) {
  const inscription = await Inscription.findOne({
    apprenantId: utilisateur._id,
    formationId,
    statut: 'ACTIVE',
  });
  if (!inscription) {
    throw new ErreurApi(403, 'Vous devez être inscrit à cette formation pour passer ce quiz.');
  }
}

// US23 : quiz à passer, sans les bonnes réponses.
async function obtenirQuizPassage(utilisateur, quizId) {
  verifierIdentifiant(quizId);
  const quiz = await Quiz.findById(quizId);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable.');
  await verifierInscriptionActive(utilisateur, quiz.formationId);

  return {
    _id: quiz._id,
    titre: quiz.titre,
    scoreMinimum: quiz.scoreMinimum,
    formationId: quiz.formationId,
    chapitreId: quiz.chapitreId,
    questions: quiz.questions.map((q) => ({
      _id: q._id,
      enonce: q.enonce,
      points: q.points,
      propositions: q.propositions.map((p) => ({
        _id: p._id,
        texte: p.texte,
      })),
    })),
  };
}

// Chaque question doit avoir une réponse choisie parmi ses propres propositions.
function verifierReponses(quiz, reponses) {
  if (!Array.isArray(reponses)) throw new ErreurApi(400, 'Réponses invalides.');
  for (const question of quiz.questions) {
    const reponse = reponses.find(
      (r) => r && r.questionId && r.questionId.toString() === question._id.toString(),
    );
    if (!reponse || !reponse.propositionId) {
      throw new ErreurApi(400, 'Répondez à toutes les questions avant de soumettre.');
    }
    if (
      !isObjectIdOrHexString(reponse.propositionId) ||
      !question.propositions.id(reponse.propositionId)
    ) {
      throw new ErreurApi(400, 'Réponse invalide pour une question.');
    }
  }
}

async function soumettreTentative(utilisateur, quizId, donnees) {
  verifierIdentifiant(quizId);
  const quiz = await Quiz.findById(quizId);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable.');

  // Vérifier que l'apprenant est inscrit à la formation (accès autorisé)
  await verifierInscriptionActive(utilisateur, quiz.formationId);
  verifierReponses(quiz, donnees.reponses || []);

  // Numéro de tentative = max existant + 1
  const derniereT = await Tentative.findOne(
    { apprenantId: utilisateur._id, quizId },
    { numeroTentative: 1 },
    { sort: { numeroTentative: -1 } },
  );
  const numeroTentative = derniereT ? derniereT.numeroTentative + 1 : 1;

  // US24 : correction automatique
  const reponsesApprenant = donnees.reponses || [];
  let pointsTotal = 0;
  let pointsMax = 0;

  const reponsesCorrigees = quiz.questions.map((question) => {
    pointsMax += question.points;
    const repApprenant = reponsesApprenant.find(
      (r) => r.questionId && r.questionId.toString() === question._id.toString(),
    );

    const propId = repApprenant?.propositionId;
    const proposition = propId ? question.propositions.id(propId) : null;

    const estCorrecte = proposition ? proposition.estCorrecte : false;
    const pointsObtenus = estCorrecte ? question.points : 0;
    pointsTotal += pointsObtenus;

    return {
      questionId: question._id,
      propositionId: propId || null,
      estCorrecte,
      pointsObtenus,
    };
  });

  const score = pointsMax > 0 ? Math.round((pointsTotal / pointsMax) * 100) : 0;
  const valide = score >= quiz.scoreMinimum;

  const tentative = await Tentative.create({
    apprenantId: utilisateur._id,
    quizId,
    numeroTentative,
    dateDebut: new Date(),
    dateFin: new Date(),
    score,
    valide,
    reponses: reponsesCorrigees,
  });

  return { tentative, quiz };
}

async function obtenirTentativeApprenant(utilisateur, tentativeId, projection) {
  verifierIdentifiant(tentativeId);
  const tentative = await Tentative.findById(tentativeId, projection);
  if (!tentative) throw new ErreurApi(404, 'Tentative introuvable.');
  if (tentative.apprenantId.toString() !== utilisateur._id.toString()) {
    throw new ErreurApi(403, 'Accès non autorisé.');
  }
  return tentative;
}

// US24 : Obtenir le résultat d'une tentative
async function obtenirResultat(utilisateur, tentativeId) {
  const tentative = await obtenirTentativeApprenant(utilisateur, tentativeId, {
    score: 1,
    valide: 1,
    numeroTentative: 1,
    apprenantId: 1,
    quizId: 1,
    dateDebut: 1,
    dateFin: 1,
  });

  const quiz = await Quiz.findById(tentative.quizId, { titre: 1, scoreMinimum: 1 });
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable.');

  return { tentative, quiz };
}

// US25 : Consulter les corrections et explications d'une tentative
async function obtenirCorrection(utilisateur, tentativeId) {
  const tentative = await obtenirTentativeApprenant(utilisateur, tentativeId);

  const quiz = await Quiz.findById(tentative.quizId);
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable.');

  const correction = quiz.questions.map((question) => {
    const reponse = tentative.reponses.find(
      (r) => r.questionId.toString() === question._id.toString(),
    );
    return {
      questionId: question._id,
      enonce: question.enonce,
      explication: question.explication || null,
      points: question.points,
      pointsObtenus: reponse ? reponse.pointsObtenus : 0,
      estCorrecte: reponse ? reponse.estCorrecte : false,
      propositionChoisieId: reponse?.propositionId || null,
      propositions: question.propositions.map((p) => ({
        _id: p._id,
        texte: p.texte,
        estCorrecte: p.estCorrecte,
      })),
    };
  });

  return {
    tentative: {
      _id: tentative._id,
      numeroTentative: tentative.numeroTentative,
      score: tentative.score,
      valide: tentative.valide,
      dateDebut: tentative.dateDebut,
      dateFin: tentative.dateFin,
    },
    quiz: {
      _id: quiz._id,
      titre: quiz.titre,
      scoreMinimum: quiz.scoreMinimum,
    },
    correction,
  };
}

// US26 : Consulter les scores de ses tentatives sur un quiz
async function listerTentativesApprenant(utilisateur, quizId) {
  verifierIdentifiant(quizId);
  const quiz = await Quiz.findById(quizId, { titre: 1, scoreMinimum: 1, formationId: 1 });
  if (!quiz) throw new ErreurApi(404, 'Quiz introuvable.');
  await verifierInscriptionActive(utilisateur, quiz.formationId);

  const tentatives = await Tentative.find(
    { apprenantId: utilisateur._id, quizId },
    { reponses: 0 },
  );
  const tentativesTriees = [...tentatives].sort(
    (a, b) => a.numeroTentative - b.numeroTentative,
  );

  return {
    quiz: {
      _id: quiz._id,
      titre: quiz.titre,
      scoreMinimum: quiz.scoreMinimum,
    },
    tentatives: tentativesTriees,
  };
}

// US28 : Tableau de bord apprenant (scores + progression par formation)
async function tableauDeBord(utilisateur) {
  const inscriptions = await Inscription.find(
    { apprenantId: utilisateur._id, statut: 'ACTIVE' },
    { formationId: 1, chapitresConsultes: 1 },
  );

  const formationIds = inscriptions.map((i) => i.formationId);
  if (formationIds.length === 0) return [];

  const [formations, quizList, tentatives] = await Promise.all([
    Formation.find(
      { _id: { $in: formationIds } },
      { titre: 1, 'chapitres._id': 1, 'chapitres.titre': 1 },
    ),
    Quiz.find(
      { formationId: { $in: formationIds } },
      { titre: 1, formationId: 1, chapitreId: 1, scoreMinimum: 1 },
    ),
    Tentative.find(
      { apprenantId: utilisateur._id },
      { quizId: 1, score: 1, valide: 1, dateFin: 1, numeroTentative: 1 },
    ),
  ]);

  const tentativesMap = new Map();
  for (const t of tentatives) {
    const cle = t.quizId.toString();
    const existant = tentativesMap.get(cle);
    if (!existant) {
      tentativesMap.set(cle, {
        meilleureScore: t.score,
        valide: Boolean(t.valide),
        nombreTentatives: 1,
        derniereDatePassage: t.dateFin,
      });
    } else {
      existant.nombreTentatives += 1;
      if (typeof t.score === 'number' && (existant.meilleureScore === null || t.score > existant.meilleureScore)) {
        existant.meilleureScore = t.score;
      }
      existant.valide = existant.valide || Boolean(t.valide);
      if (t.dateFin && (!existant.derniereDatePassage || t.dateFin > existant.derniereDatePassage)) {
        existant.derniereDatePassage = t.dateFin;
      }
    }
  }

  return formations.map((formation) => {
    const inscription = inscriptions.find(
      (i) => i.formationId.toString() === formation._id.toString(),
    );
    const chapitresTermines = inscription
      ? (inscription.chapitresConsultes || []).filter((c) => Boolean(c.dateTerminaison)).length
      : 0;
    const totalChapitres = (formation.chapitres || []).length;

    const quizFormation = quizList.filter(
      (q) => q.formationId.toString() === formation._id.toString(),
    );

    const quizStats = quizFormation.map((quiz) => {
      const stat = tentativesMap.get(quiz._id.toString());
      return {
        quizId: quiz._id,
        quizTitre: quiz.titre,
        chapitreId: quiz.chapitreId,
        scoreMinimum: quiz.scoreMinimum,
        meilleureScore: stat ? stat.meilleureScore : null,
        valide: stat ? stat.valide : false,
        nombreTentatives: stat ? stat.nombreTentatives : 0,
        derniereDatePassage: stat ? stat.derniereDatePassage : null,
      };
    });

    const quizValides = quizStats.filter((q) => q.valide).length;
    const totalQuiz = quizStats.length;

    return {
      formationId: formation._id,
      formationTitre: formation.titre,
      progression: {
        chapitresTermines,
        totalChapitres,
        pourcentageChapitres:
          totalChapitres > 0 ? Math.round((chapitresTermines / totalChapitres) * 100) : 0,
        quizValides,
        totalQuiz,
        pourcentageQuiz: totalQuiz > 0 ? Math.round((quizValides / totalQuiz) * 100) : 0,
      },
      quiz: quizStats,
    };
  });
}

module.exports = {
  creerOuModifierQuiz,
  obtenirQuiz,
  obtenirQuizPassage,
  soumettreTentative,
  obtenirResultat,
  obtenirCorrection,
  listerTentativesApprenant,
  tableauDeBord,
};
