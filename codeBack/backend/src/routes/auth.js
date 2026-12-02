const router = require('express').Router();
const { authentifier } = require('../middlewares/authentification');
const controller = require('../controllers/auth');

// Public
router.post('/inscription', controller.inscrire); // US01
router.post('/connexion', controller.connecter);   // US02

// Utilisateur connecté
router.post('/deconnexion', authentifier, controller.deconnecter); // US02
router.get('/moi', authentifier, controller.moi);                  // US03
router.patch('/moi', authentifier, controller.modifierProfil);     // US04
router.put('/moi/mot-de-passe', authentifier, controller.changerMotDePasse); // US04

module.exports = router;
