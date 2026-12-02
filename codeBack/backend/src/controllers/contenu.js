// US19 : le contrôleur transforme la requête en DTO, appelle le service, répond.
const service = require('../services/contenu');
const mapper = require('../dto/contenu');

// Express 5 transmet automatiquement les erreurs async au middleware erreurs.js.
async function obtenir(req, res) {
  res.json(await service.lireContenu(mapper.versDemandeContenu(req)));
}

module.exports = { obtenir };
