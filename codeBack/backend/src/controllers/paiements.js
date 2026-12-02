// US18 : le contrôleur transforme la requête en DTO, appelle le service, répond.
const service = require('../services/paiements');
const mapper = require('../dto/paiement');

// Express 5 transmet automatiquement les erreurs async au middleware erreurs.js.
async function checkout(req, res) {
  const resultat = await service.creerCheckout(mapper.versDemandeCheckout(req));
  res.status(201).json(resultat);
}

async function statut(req, res) {
  res.json(await service.lireStatut(mapper.versDemandeStatut(req)));
}

// Appelé par Stripe : req.body est le corps brut (express.raw monté dans app.js).
async function webhook(req, res) {
  await service.traiterWebhook(mapper.versDemandeWebhook(req));
  res.sendStatus(200);
}

module.exports = { checkout, statut, webhook };
