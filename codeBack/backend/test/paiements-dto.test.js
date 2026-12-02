// US18 : le contrôleur ne passe jamais req brut au service (dto/paiement.js).
const { test } = require('node:test');
const assert = require('node:assert');
const mapper = require('../src/dto/paiement');

const utilisateur = { _id: 'abc123', roles: ['APPRENANT'], motDePasse: 'secret' };

test('demande de checkout : apprenant du jeton, formationId nettoyé, rien d\'autre', () => {
  const req = { utilisateur, body: { formationId: '  f1  ', prix: 0, apprenantId: 'pirate' } };
  assert.deepStrictEqual(mapper.versDemandeCheckout(req), { apprenantId: 'abc123', formationId: 'f1' });
});

test('demande de checkout : formationId absent ou non textuel devient une chaîne vide', () => {
  assert.strictEqual(mapper.versDemandeCheckout({ utilisateur, body: undefined }).formationId, '');
  assert.strictEqual(mapper.versDemandeCheckout({ utilisateur, body: { formationId: { $ne: null } } }).formationId, '');
});

test('demande de statut : apprenant du jeton et paiementId de l\'URL', () => {
  const req = { utilisateur, params: { paiementId: ' p1 ' } };
  assert.deepStrictEqual(mapper.versDemandeStatut(req), { apprenantId: 'abc123', paiementId: 'p1' });
});

test('demande de webhook : corps brut et signature, sans le reste de la requête', () => {
  const corps = Buffer.from('{}');
  const req = { body: corps, headers: { 'stripe-signature': 'sig', cookie: 'x' } };
  assert.deepStrictEqual(mapper.versDemandeWebhook(req), { corpsBrut: corps, signature: 'sig' });
});

test('nouveau paiement : EN_ATTENTE avec la référence et le moyen de la passerelle', () => {
  const paiementId = mapper.nouvelIdentifiantPaiement();
  const p = mapper.versNouveauPaiement({ paiementId, montant: 20, session: { moyen: 'CARTE', reference: 'cs_1' } });
  assert.deepStrictEqual(p, { _id: paiementId, montant: 20, moyen: 'CARTE', referenceTransaction: 'cs_1', statut: 'EN_ATTENTE' });
});

test('DTO de sortie : checkout et statut n\'exposent que le nécessaire', () => {
  const paiement = { _id: mapper.nouvelIdentifiantPaiement(), statut: 'CONFIRME', referenceTransaction: 'cs_1' };
  assert.deepStrictEqual(mapper.versCheckoutDto({ url: 'u', reference: 'cs_1' }, paiement),
    { url: 'u', paiementId: String(paiement._id) });
  assert.deepStrictEqual(
    mapper.versStatutDto(paiement, { statut: 'ACTIVE', formationId: 'f1', paiements: [] }, { titre: 'Node.js' }),
    { paiement: 'CONFIRME', inscription: 'ACTIVE', formationId: 'f1', titre: 'Node.js' });
});
