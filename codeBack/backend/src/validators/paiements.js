// US18 : validation des requêtes de paiement.
const { body, param } = require('express-validator');
const { valider } = require('./commun');

const ID_INVALIDE = 'Identifiant invalide.';

// POST /api/paiements/checkout : seul formationId vient du client (le prix est lu par le serveur).
const checkout = [
  body('formationId')
    .isString().withMessage(ID_INVALIDE).bail()
    .trim()
    .isMongoId().withMessage(ID_INVALIDE),
  valider,
];

// GET /api/paiements/:paiementId/statut
const statut = [
  param('paiementId').isMongoId().withMessage(ID_INVALIDE),
  valider,
];

module.exports = { checkout, statut };
