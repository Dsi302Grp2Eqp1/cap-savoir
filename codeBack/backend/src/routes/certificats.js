// Routes certificats — US30, US31, US32
const router = require('express').Router();
const { authentifier, exigerRole } = require('../middlewares/authentification');
const ctrl = require('../controllers/certificats');
const validators = require('../validators/certificats');

// Mes certificats : la liste de l'apprenant connecté
router.get('/', authentifier, exigerRole('APPRENANT'), ctrl.lister);

// US32 : vérification publique (sans connexion)
router.get('/verification/:identifiant', validators.verification, ctrl.verifier);

// US30 : obtenir (ou récupérer) le certificat d'une formation terminée
router.post('/formations/:formationId', authentifier, exigerRole('APPRENANT'), validators.delivrance, ctrl.delivrer);

// US31 : télécharger son certificat en PDF
router.get('/:identifiant/pdf', authentifier, exigerRole('APPRENANT'), validators.telechargement, ctrl.telecharger);

module.exports = router;
