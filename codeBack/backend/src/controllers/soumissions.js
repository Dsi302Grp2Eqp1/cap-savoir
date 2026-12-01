const service = require('../services/soumissions');

async function soumettre(req, res) {
  const resultat = await service.soumettre(req.utilisateur, req.params.formationId);
  res.status(201).json(resultat);
}

module.exports = { soumettre };
