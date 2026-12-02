const router = require('express').Router();
const { authentifier, exigerRole } = require('../middlewares/authentification');
const controller = require('../controllers/contenu');
const ressources = require('../controllers/ressources-apprenant');
const validators = require('../validators/contenu');

// US19 : réservé aux apprenants connectés ; l'accès exige une inscription ACTIVE.
router.use(authentifier, exigerRole('APPRENANT'));
router.get('/:formationId', validators.contenu, controller.obtenir);
// US21 : ces trois routes héritent du même middleware apprenant ci-dessus.
router.post('/:formationId/chapitres/:chapitreId/consultation', ressources.consulter);
router.post('/:formationId/chapitres/:chapitreId/terminaison', ressources.terminer);
router.get('/:formationId/chapitres/:chapitreId/ressources/:ressourceId/fichier', ressources.fichier);

module.exports = router;
