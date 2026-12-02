// US19 : validation de la requête d'accès au contenu d'une formation.
const { param } = require('express-validator');
const { valider } = require('./commun');

// GET /api/contenu/:formationId
const contenu = [
  param('formationId').isMongoId().withMessage('Identifiant invalide.'),
  valider,
];

module.exports = { contenu };
