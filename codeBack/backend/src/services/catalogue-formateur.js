const { Formation, Demande } = require('../models');
const formations = require('./formations');
const ErreurApi = require('../utils/erreur-api');

const STATUTS = ['BROUILLON', 'SOUMISE', 'PUBLIEE', 'ARCHIVEE'];

function lireEntier(valeur, defaut, maximum) {
  if (valeur === undefined) return defaut;
  if (typeof valeur !== 'string' || !/^\d+$/.test(valeur) || Number(valeur) < 1 || Number(valeur) > maximum) {
    throw new ErreurApi(400, 'Pagination invalide.');
  }
  return Number(valeur);
}

async function lister(utilisateur, criteres = {}) {
  if (Object.keys(criteres).some(cle => !['statut', 'page', 'limite'].includes(cle))) {
    throw new ErreurApi(400, 'Critères de catalogue invalides.');
  }
  const filtre = { 'formateur._id': utilisateur._id };
  if (criteres.statut !== undefined && criteres.statut !== '') {
    if (!STATUTS.includes(criteres.statut)) throw new ErreurApi(400, 'Statut de formation invalide.');
    filtre.statut = criteres.statut;
  }
  const page = lireEntier(criteres.page, 1, 1000000);
  const limite = lireEntier(criteres.limite, 20, 50);
  // Pagination pour accéder à toutes les formations, sans la limite de 100
  // de la liste rapide de l'éditeur. Le propriétaire est toujours côté serveur.
  const [liste, total] = await Promise.all([
    Formation.find(filtre).select('-chapitres').sort({ _id: -1 }).skip((page - 1) * limite).limit(limite),
    Formation.countDocuments(filtre),
  ]);
  return { formations: liste, total, page, limite };
}

async function archiver(utilisateur, formationId) {
  const formation = await formations.obtenir(utilisateur, formationId);
  if (!['BROUILLON', 'PUBLIEE'].includes(formation.statut)) {
    throw new ErreurApi(409, 'Une formation soumise à validation ou déjà archivée ne peut pas être archivée.');
  }
  const modificationEnAttente = await Demande.exists({
    formationId, type: 'VALIDATION', typeValidation: 'MODIFICATION', statut: 'EN_ATTENTE',
  });
  if (modificationEnAttente) throw new ErreurApi(409, 'Attendez la décision sur la modification avant d’archiver.');
  formation.statutAvantArchivage = formation.statut;
  formation.statut = 'ARCHIVEE';
  // save() conserve le contrôle de concurrence __v du modèle existant.
  return formation.save();
}

async function restaurer(utilisateur, formationId) {
  const formation = await formations.obtenir(utilisateur, formationId);
  if (formation.statut !== 'ARCHIVEE') throw new ErreurApi(409, 'Seule une formation archivée peut être restaurée.');
  // Une ancienne archive sans historique revient en brouillon, jamais publiée
  // sans preuve qu'elle était déjà validée par l'agent.
  formation.statut = formation.statutAvantArchivage || 'BROUILLON';
  formation.statutAvantArchivage = undefined;
  return formation.save();
}

module.exports = { lister, archiver, restaurer };
