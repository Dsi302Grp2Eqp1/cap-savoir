// Back-office agent : consultation et recherche des formations (US39, US40).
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

// US39 : détail d'une formation (chapitres, ressources) avant décision.
async function detailFormation(req, res) {
  const resultat = await validation.detail(req.params.id);
  res.render('back-office/formation', {
    formation: resultat.formation,
    demande: resultat.demande,
    libellesFormation: LIBELLES_FORMATION,
  });
}

module.exports = { listerFormations, detailFormation };