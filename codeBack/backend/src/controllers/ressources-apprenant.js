const service = require('../services/ressources-apprenant');

async function consulter(req, res) {
  const chapitre = await service.consulter(
    req.utilisateur,
    req.params.formationId,
    req.params.chapitreId,
  );
  res.json(chapitre);
}
async function terminer(req, res) {
  const progression = await service.terminer(
    req.utilisateur,
    req.params.formationId,
    req.params.chapitreId,
  );
  res.json(progression);
}
async function fichier(req, res) {
  const resultat = await service.obtenirFichier(
    req.utilisateur,
    req.params.formationId,
    req.params.chapitreId,
    req.params.ressourceId,
  );
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Disposition', 'inline');
  res.type(resultat.metadata.format);
  res.sendFile(resultat.chemin);
}

module.exports = { consulter, terminer, fichier };
