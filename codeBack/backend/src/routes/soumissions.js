const router = require('express').Router();
const { authentifier, exigerRole } = require('../middlewares/authentification');
const controller = require('../controllers/soumissions');

router.use(authentifier, exigerRole('FORMATEUR'));
router.post('/:formationId/soumission', controller.soumettre);

module.exports = router;
