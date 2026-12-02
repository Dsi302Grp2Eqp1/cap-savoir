// Validation de la requête (couche présentation, avant le contrôleur) avec express-validator.
// Le service garde ses propres contrôles : c'est une seconde barrière, pas un remplacement.
const { validationResult } = require('express-validator');
const ErreurApi = require('../utils/erreur-api');

// Transforme le premier échec de validation en erreur 400 gérée par middlewares/erreurs.js.
function valider(req, res, next) {
  const resultat = validationResult(req);
  if (resultat.isEmpty()) return next();
  throw new ErreurApi(400, resultat.array({ onlyFirstError: true })[0].msg);
}

module.exports = { valider };
