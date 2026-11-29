// Back-office agent : modifications de formations publiées (US14).
const service = require('../services/modifications-agent');

const CHAMPS = [
  { cle: 'titre', libelle: 'Titre' },
  { cle: 'description', libelle: 'Description' },
  { cle: 'categories', libelle: 'Catégories' },
  { cle: 'prix', libelle: 'Prix' },
];

function texte(valeur) {
  if (Array.isArray(valeur)) {
    return valeur.join(', ');
  }
  if (valeur === null || valeur === undefined) {
    return '';
  }
  return String(valeur);
}

// Compare la version publiée avec la version proposée, champ par champ.
function construireDiff(formation, contenu) {
  const lignes = [];
  for (let i = 0; i < CHAMPS.length; i++) {
    const cle = CHAMPS[i].cle;
    const avant = texte(formation[cle]);
    const apres = texte(contenu ? contenu[cle] : '');
    lignes.push({
      libelle: CHAMPS[i].libelle,
      avant: avant,
      apres: apres,
      change: avant !== apres,
    });
  }
  return lignes;
}

async function listerModifications(req, res) {
  let message = null;
  if (req.query.ok === 'acceptee') {
    message = 'Modification validée : la formation publiée a été mise à jour.';
  }
  if (req.query.ok === 'refusee') {
    message = 'Modification refusée : la version publiée est conservée.';
  }
  const modifications = await service.lister();
  res.render('back-office/modifications', {
    modifications: modifications,
    message: message,
  });
}

// Affiche le détail avec le diff (et un message d'erreur éventuel).
async function afficherDetail(req, res, erreur, codeHttp) {
  const resultat = await service.detail(req.params.id);
  res.status(codeHttp || 200).render('back-office/modification', {
    demande: resultat.demande,
    formation: resultat.formation,
    diff: construireDiff(resultat.formation, resultat.demande.contenuPropose),
    erreur: erreur || null,
  });
}

async function detailModification(req, res) {
  await afficherDetail(req, res, null, 200);
}

async function decider(req, res, decision, resultat) {
  try {
    await service.traiter(req.params.id, req.utilisateur, {
      decision: decision,
      commentaire: req.body ? req.body.commentaire : '',
    });
    res.redirect('/backoffice/modifications?ok=' + resultat);
  } catch (err) {
    if (err.statut !== 400 && err.statut !== 404 && err.statut !== 409) {
      throw err;
    }
    await afficherDetail(req, res, err.message, err.statut);
  }
}

function accepter(req, res) {
  return decider(req, res, 'accepter', 'acceptee');
}

function refuser(req, res) {
  return decider(req, res, 'refuser', 'refusee');
}

module.exports = { listerModifications, detailModification, accepter, refuser };