const router = require('express').Router();
const controller = require('../controllers/catalogue');

router.get('/', controller.rechercher);
router.get('/categories', controller.listerCategories);
router.get('/:formationId/image', controller.image);

module.exports = router;