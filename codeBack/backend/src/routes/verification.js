// US32 : page publique de vérification (cible du QR Code), sans connexion.
const router = require('express').Router();
const ctrl = require('../controllers/certificats');

router.get('/', ctrl.pageFormulaire);
router.get('/:identifiant', ctrl.pageResultat);

module.exports = router;
