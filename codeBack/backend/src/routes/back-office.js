// Back-office agent (EJS). Monté sur /backoffice dans app.js.
const express = require('express');
const { exigerAgent } = require('../middlewares/back-office');
const controller = require('../controllers/back-office');
const formations = require('../controllers/back-office-formations');
const modifications = require('../controllers/back-office-modifications');
const historique = require('../controllers/back-office-historique');
const LIBELLES = { EN_ATTENTE: 'En attente', ACCEPTEE: 'Acceptée', REFUSEE: 'Refusée' };
const FORMAT_DATE = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Africa/Tunis',
});

const router = express.Router();
router.use(express.urlencoded({ extended: false, limit: '20kb' }));
router.use((req, res, next) => {
  res.locals.libelles = LIBELLES;
  res.locals.formaterDate = (date) => (date ? FORMAT_DATE.format(new Date(date)) : '');
  next();
});

// Public
router.get('/', (req, res) => res.redirect('/backoffice/demandes'));
router.get('/connexion', controller.pageConnexion);
router.post('/connexion', controller.connecter);
router.post('/connexion/jeton', controller.connecterAvecJeton); // agent venant d'Angular

// Agent connecté
router.use(exigerAgent);
router.post('/deconnexion', controller.deconnecter);
router.get('/demandes', controller.listerDemandes);               // US06
router.get('/demandes/:id', controller.detailDemande);            // US06
router.get('/demandes/:id/cv', controller.telechargerCv);         // US06
router.post('/demandes/:id/accepter', controller.accepter);       // US38
router.post('/demandes/:id/refuser', controller.refuser);         // US38

router.get('/formations', formations.listerFormations);           // US39 + US40
router.get('/formations/:id', formations.detailFormation);        // US39
router.post('/formations/:id/accepter', formations.accepter);     // US12
router.post('/formations/:id/refuser', formations.refuser);       // US12

router.get('/modifications', modifications.listerModifications);      // US14
router.get('/modifications/:id', modifications.detailModification);   // US14
router.post('/modifications/:id/accepter', modifications.accepter);   // US14
router.post('/modifications/:id/refuser', modifications.refuser);     // US14
router.get('/historique', historique.afficher);
// Les erreurs du back-office s'affichent dans une page, pas en JSON.
// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  const statut = err.statut || (err.name === 'CastError' ? 404 : 500);
  if (statut === 500) console.error(err);
  res.status(statut).render('back-office/erreur', {
    statut,
    message: statut === 500 ? 'Erreur interne du serveur.' : err.message,
  });
});

module.exports = router;