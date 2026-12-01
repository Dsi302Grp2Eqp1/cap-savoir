const { isObjectIdOrHexString } = require('mongoose');
const repository = require('../repositories/ressources-apprenant');
const fichiers = require('./fichiers');
const ErreurApi = require('../utils/erreur-api');

function verifierIdentifiants(...ids) {
  for (const id of ids) {
    if (!isObjectIdOrHexString(id)) {
      throw new ErreurApi(400, 'Identifiant invalide.');
    }
  }
}

async function obtenirChapitre(utilisateur, formationId, chapitreId) {
  verifierIdentifiants(formationId, chapitreId);
  const inscription = await repository.trouverInscriptionPayee(utilisateur._id, formationId);
  if (!inscription) {
    throw new ErreurApi(403, 'Accès refusé : inscription active et paiement confirmé requis.');
  }
  const formation = await repository.trouverFormation(formationId);
  if (!formation) {
    throw new ErreurApi(404, 'Formation introuvable.');
  }
  if (formation.statut !== 'PUBLIEE' && formation.statut !== 'ARCHIVEE') {
    throw new ErreurApi(403, 'Le contenu de cette formation n’est pas disponible.');
  }
  const chapitre = formation.chapitres.find(c => String(c._id) === chapitreId);
  if (!chapitre) {
    throw new ErreurApi(404, 'Chapitre introuvable.');
  }
  return { formation, chapitre, inscription };
}

async function enregistrerProgression(contexte, chapitreId, terminer) {
  const maintenant = new Date();
  await repository.ajouterSuiviSiAbsent(contexte.inscription, chapitreId, maintenant);
  if (terminer) {
    await repository.marquerTermineSiNecessaire(contexte.inscription, chapitreId, maintenant);
  }
  const inscription = await repository.actualiserConsultation(contexte.inscription, chapitreId, maintenant);
  if (!inscription) {
    throw new ErreurApi(403, 'Votre inscription ne permet plus cet accès.');
  }
  return inscription.chapitresConsultes.find(c => String(c.chapitreId) === chapitreId);
}

function resumeChapitre(chapitre) {
  if (!chapitre) return null;
  return { _id: chapitre._id, titre: chapitre.titre };
}

async function consulter(utilisateur, formationId, chapitreId) {
  const contexte = await obtenirChapitre(utilisateur, formationId, chapitreId);
  const progression = await enregistrerProgression(contexte, chapitreId, false);
  const chapitres = contexte.formation.chapitres.slice().sort((a, b) => a.ordre - b.ordre);
  const index = chapitres.findIndex(c => String(c._id) === chapitreId);
  const quiz = await repository.trouverQuiz(formationId, chapitreId);
  const ressources = [];
  const ressourcesTriees = contexte.chapitre.ressources.slice().sort((a, b) => a.ordre - b.ordre);
  for (const ressource of ressourcesTriees) {
    // On donne au navigateur les informations d'affichage, sans l'URL disque.
    ressources.push({
      _id: ressource._id,
      titre: ressource.titre,
      type: ressource.type,
      ordre: ressource.ordre,
      nomFichier: ressource.contenu.nom,
      format: ressource.contenu.format,
      taille: ressource.contenu.taille,
    });
  }
  let quizId = null;
  if (quiz) quizId = quiz._id;
  return {
    _id: contexte.chapitre._id, titre: contexte.chapitre.titre,
    description: contexte.chapitre.description, ordre: contexte.chapitre.ordre,
    formationTitre: contexte.formation.titre, progression,
    precedent: resumeChapitre(chapitres[index - 1]),
    suivant: resumeChapitre(chapitres[index + 1]),
    quizId,
    ressources,
  };
}

async function terminer(utilisateur, formationId, chapitreId) {
  const contexte = await obtenirChapitre(utilisateur, formationId, chapitreId);
  return enregistrerProgression(contexte, chapitreId, true);
}

async function obtenirFichier(utilisateur, formationId, chapitreId, ressourceId) {
  verifierIdentifiants(ressourceId);
  const { formation, chapitre } = await obtenirChapitre(utilisateur, formationId, chapitreId);
  const ressource = chapitre.ressources.find(r => String(r._id) === ressourceId);
  if (!ressource) throw new ErreurApi(404, 'Ressource introuvable dans ce chapitre.');
  // L'URL disque et le propriétaire viennent de la formation, jamais du client.
  return fichiers.retrouver(formation.formateur._id, ressource.contenu.url, ressource.type);
}

module.exports = { consulter, terminer, obtenirFichier };
