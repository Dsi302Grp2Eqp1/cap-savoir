// US30 / US31 / US32 : validation des requêtes de certificat.
const { param } = require('express-validator');
const { valider } = require('./commun');

// Même forme que FORMAT_IDENTIFIANT du service, sans la casse (le DTO met en majuscules).
const IDENTIFIANT = /^CS-[0-9A-F]{10}$/i;

// US30 : POST /api/certificats/formations/:formationId
const delivrance = [
  param('formationId').isMongoId().withMessage('Identifiant invalide.'),
  valider,
];

// US31 : GET /api/certificats/:identifiant/pdf
const telechargement = [
  param('identifiant').matches(IDENTIFIANT).withMessage('Identifiant de certificat invalide.'),
  valider,
];

// US32 : GET /api/certificats/verification/:identifiant (public).
// Un identifiant mal formé n'est pas une erreur : la vérification répond « invalide » (404).
// On bloque seulement les valeurs absurdes (trop longues).
const verification = [
  param('identifiant').isLength({ max: 100 }).withMessage('Identifiant de certificat invalide.'),
  valider,
];

module.exports = { delivrance, telechargement, verification };
