// Back-office agent : formations (US39, US40, US12).
const validation = require('../services/validation');

const STATUTS_FORMATION = ['BROUILLON', 'SOUMISE', 'PUBLIEE', 'ARCHIVEE'];
const LIBELLES_FORMATION = {
  BROUILLON: 'Brouillon',
  SOUMISE: 'Soumise',
  PUBLIEE: 'Publiée',
  ARCHIVEE: 'Archivée',
};

// US39 + US40 : par défaut on montre les formations soumises.
async function listerFormations(req, res) {
  const q = req.query.q || '';
  const formateur = req.query.formateur || '';
  const statut = req.query.statut === undefined ? 'SOUMISE' : req.query.statut;

  const resultat = await validation.rechercher({ q: q, formateur: formateur, statut: statut });

  res.render('back-office/formations', {
    formations: resultat.formations,
    message: resultat.message,
    q: q,
    formateur: formateur,
    statut: statut,
    statutsFormation: STATUTS_FORMATION,
    libellesFormation: LIBELLES_FORMATION,
  });
}

// Affiche la page de détail (avec un message de succès ou d'erreur éventuel).
async function afficherDetail(req, res, erreur, message, codeHttp) {
  const resultat = await validation.detail(req.params.id);
  res.status(codeHttp || 200).render('back-office/formation', {
    formation: resultat.formation,
    demande: resultat.demande,
    libellesFormation: LIBELLES_FORMATION,
    erreur: erreur || null,
    message: message || null,
  });
}

// US39 : détail d'une formation avant décision.
async function detailFormation(req, res) {
  let message = null;
  if (req.query.ok === 'acceptee') {
    message = 'Formation acceptée et publiée.';
  }
  if (req.query.ok === 'refusee') {
    message = 'Formation refusée : elle repasse en brouillon.';
  }
  await afficherDetail(req, res, null, message, 200);
}

// US12 : traite la décision. Erreur 400 ou 409 : on réaffiche la page avec le message.
async function decider(req, res, decision, resultat) {
  try {
    await validation.traiter(req.params.id, req.utilisateur, {
      decision: decision,
      commentaire: req.body ? req.body.commentaire : '',
    });
    res.redirect('/backoffice/formations/' + req.params.id + '?ok=' + resultat);
  } catch (err) {
    if (err.statut !== 400 && err.statut !== 404 && err.statut !== 409) {
      throw err;
    }
    await afficherDetail(req, res, err.message, null, err.statut);
  }
}

function accepter(req, res) {
  return decider(req, res, 'accepter', 'acceptee');
}

function refuser(req, res) {
  return decider(req, res, 'refuser', 'refusee');
}

module.exports = { listerFormations, detailFormation, accepter, refuser };