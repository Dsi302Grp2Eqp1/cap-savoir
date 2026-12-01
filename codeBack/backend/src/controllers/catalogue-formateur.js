const service = require('../services/catalogue-formateur');

async function lister(req, res) {
  res.json(await service.lister(req.utilisateur, req.query));
}
async function archiver(req, res) {
  res.json(await service.archiver(req.utilisateur, req.params.formationId));
}
async function restaurer(req, res) {
  res.json(await service.restaurer(req.utilisateur, req.params.formationId));
}

module.exports = { lister, archiver, restaurer };
