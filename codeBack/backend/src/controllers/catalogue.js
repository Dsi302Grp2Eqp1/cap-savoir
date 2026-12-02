const service = require('../services/catalogue');

async function rechercher(req, res) {
  const resultat = await service.rechercher(req.query);
  res.json(resultat);
}

async function listerCategories(req, res) {
  const categories = await service.listerCategories();
  res.json(categories);
}

async function image(req, res) {
  const fichier = await service.image(req.params.formationId);
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'public, max-age=3600');
  res.type(fichier.metadata.format);
  res.sendFile(fichier.chemin);
}

module.exports = { rechercher, listerCategories, image };