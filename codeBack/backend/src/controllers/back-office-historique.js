const service = require('../services/historique');

async function afficher(req, res) {
  const type = req.query.type || '';
  const decision = req.query.decision || '';
  const tri = req.query.tri || 'desc';

  const lignes = await service.lister(req.utilisateur._id, {
    type: type,
    decision: decision,
    tri: tri
  });

  res.render('back-office/historique', {
    lignes: lignes,
    type: type,
    decision: decision,
    tri: tri
  });
}

module.exports = { afficher };