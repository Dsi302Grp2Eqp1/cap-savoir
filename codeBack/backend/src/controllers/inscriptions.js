const service = require('../services/inscriptions');

async function inscrire(req, res) {
  const inscription = await service.inscrire(req.utilisateur._id, req.body.formationId);
  res.status(201).json(inscription);
}

async function mesInscriptions(req, res) {
  res.json(await service.mesInscriptions(req.utilisateur._id));
}

module.exports = { inscrire, mesInscriptions };