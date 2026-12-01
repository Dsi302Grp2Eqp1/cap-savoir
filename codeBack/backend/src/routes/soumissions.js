const router = require('express').Router();
const controller = require('../controllers/soumissions');

// Monté dans routes/formations.js après son router.use(authentifier, exigerRole).
// Les protections du routeur parent s'appliquent donc aussi à cette route.
router.post('/:formationId/soumission', controller.soumettre);

module.exports = router;
