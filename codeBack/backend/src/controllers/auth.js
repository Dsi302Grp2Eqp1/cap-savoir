const service = require('../services/auth');

async function inscrire(req, res) {
  const utilisateur = await service.inscrire(req.body || {});
  res.status(201).json(utilisateur);
}

async function connecter(req, res) {
  const session = await service.connecter(req.body || {});
  res.json(session);
}

async function deconnecter(req, res) {
  await service.deconnecter(req.utilisateur);
  res.sendStatus(204);
}

async function moi(req, res) {
  res.json(service.profilPublic(req.utilisateur));
}

async function modifierProfil(req, res) {
  res.json(await service.modifierProfil(req.utilisateur, req.body || {}));
}

async function changerMotDePasse(req, res) {
  res.json(await service.changerMotDePasse(req.utilisateur, req.body || {}));
}

module.exports = { inscrire, connecter, deconnecter, moi, modifierProfil, changerMotDePasse };
