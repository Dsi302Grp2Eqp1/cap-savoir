const router = require('express').Router();
const { authentifier, exigerRole } = require('../middlewares/authentification');
const controller = require('../controllers/catalogue-formateur');

router.use(authentifier, exigerRole('FORMATEUR'));
router.get('/', controller.lister);
router.post('/:formationId/archivage', controller.archiver);
router.post('/:formationId/restauration', controller.restaurer);

module.exports = router;
