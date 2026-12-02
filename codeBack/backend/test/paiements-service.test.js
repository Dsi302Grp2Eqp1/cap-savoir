// US18 : tests de la logique de paiement (services/paiements.js).
// Repository et passerelle simulés : aucun appel réseau, aucune connexion MongoDB.
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const repository = require('../src/repositories/paiements');
const passerelle = require('../src/services/passerelle');
const service = require('../src/services/paiements');

const id = () => new Types.ObjectId();
const apprenantId = String(id());
const formation = { _id: id(), titre: 'Formation test', prix: 20, statut: 'PUBLIEE' };
const inscriptionDe = (statutPaiement, statutInscription, paiementId) => ({
  formationId: formation._id,
  statut: statutInscription,
  paiements: [{ _id: paiementId, statut: statutPaiement, referenceTransaction: 'cs_test_1' }],
});

test('checkout : identifiant de formation invalide : 400', async () => {
  await assert.rejects(service.creerCheckout({ apprenantId, formationId: 'pas-un-id' }), { statut: 400 });
  await assert.rejects(service.creerCheckout({ apprenantId, formationId: '' }), { statut: 400 });
});

test('checkout : formation introuvable ou non publiée : 404', async (t) => {
  t.mock.method(repository, 'trouverFormationPubliee', async () => null);
  await assert.rejects(service.creerCheckout({ apprenantId, formationId: String(formation._id) }), { statut: 404 });
});

test('checkout : formation gratuite : 400', async (t) => {
  t.mock.method(repository, 'trouverFormationPubliee', async () => ({ ...formation, prix: 0 }));
  await assert.rejects(service.creerCheckout({ apprenantId, formationId: String(formation._id) }), { statut: 400 });
});

test('checkout : déjà payé : 409, sans appeler la passerelle', async (t) => {
  t.mock.method(repository, 'trouverFormationPubliee', async () => formation);
  t.mock.method(repository, 'obtenirOuCreerInscription', async () => ({ _id: id(), statut: 'ACTIVE' }));
  const creer = t.mock.method(passerelle, 'creerSession', async () => ({}));
  await assert.rejects(service.creerCheckout({ apprenantId, formationId: String(formation._id) }), { statut: 409 });
  assert.strictEqual(creer.mock.callCount(), 0);
});

test('checkout : le montant vient de la formation et le paiement est enregistré EN_ATTENTE', async (t) => {
  const inscriptionId = id();
  t.mock.method(repository, 'trouverFormationPubliee', async () => formation);
  const inscrire = t.mock.method(repository, 'obtenirOuCreerInscription',
    async () => ({ _id: inscriptionId, statut: 'EN_ATTENTE_PAIEMENT' }));
  const creer = t.mock.method(passerelle, 'creerSession',
    async () => ({ reference: 'cs_test_1', moyen: 'CARTE', url: 'https://paiement.test/cs_test_1' }));
  const ajout = t.mock.method(repository, 'ajouterPaiement', async () => ({}));

  const res = await service.creerCheckout({ apprenantId, formationId: String(formation._id) });

  assert.strictEqual(res.url, 'https://paiement.test/cs_test_1');
  assert.strictEqual(inscrire.mock.calls[0].arguments[0], apprenantId);
  assert.strictEqual(creer.mock.calls[0].arguments[0].montant, 20);
  const [idInscription, paiement] = ajout.mock.calls[0].arguments;
  assert.strictEqual(idInscription, inscriptionId);
  assert.strictEqual(paiement.statut, 'EN_ATTENTE');
  assert.strictEqual(paiement.montant, 20);
  assert.strictEqual(paiement.moyen, 'CARTE');
  assert.strictEqual(paiement.referenceTransaction, 'cs_test_1');
  assert.strictEqual(String(paiement._id), res.paiementId);
});

test('webhook : paiement confirmé : le repository confirme, avec la référence et le montant', async (t) => {
  t.mock.method(passerelle, 'lireEvenement', () => 'cs_ok');
  t.mock.method(passerelle, 'verifier', async () => ({ montant: 20, statut: 'CONFIRME' }));
  const confirmer = t.mock.method(repository, 'confirmerPaiement', async () => ({}));
  const echouer = t.mock.method(repository, 'echouerPaiement', async () => ({}));

  await service.traiterWebhook({ corpsBrut: Buffer.from('{}'), signature: 'signature' });

  assert.deepStrictEqual(confirmer.mock.calls[0].arguments[0], { reference: 'cs_ok', montant: 20 });
  assert.strictEqual(echouer.mock.callCount(), 0);
});

test('webhook : paiement échoué : aucun accès accordé', async (t) => {
  t.mock.method(passerelle, 'lireEvenement', () => 'cs_ko');
  t.mock.method(passerelle, 'verifier', async () => ({ montant: 20, statut: 'ECHOUE' }));
  const confirmer = t.mock.method(repository, 'confirmerPaiement', async () => ({}));
  const echouer = t.mock.method(repository, 'echouerPaiement', async () => ({}));

  await service.traiterWebhook({ corpsBrut: Buffer.from('{}'), signature: 'signature' });

  assert.deepStrictEqual(echouer.mock.calls[0].arguments[0], { reference: 'cs_ko', montant: 20 });
  assert.strictEqual(confirmer.mock.callCount(), 0);
});

test('webhook : signature invalide : 400', async (t) => {
  t.mock.method(passerelle, 'lireEvenement', () => { throw new Error('signature'); });
  await assert.rejects(service.traiterWebhook({ corpsBrut: Buffer.from('{}'), signature: 'x' }), { statut: 400 });
});

test('statut : un apprenant ne lit que ses propres paiements (404 sinon)', async (t) => {
  const lecture = t.mock.method(repository, 'trouverInscriptionParPaiement', async () => null);
  const paiementId = String(id());

  await assert.rejects(service.lireStatut({ apprenantId, paiementId }), { statut: 404 });
  assert.deepStrictEqual(lecture.mock.calls[0].arguments, [apprenantId, paiementId]);
});

test('statut : identifiant de paiement invalide : 400', async () => {
  await assert.rejects(service.lireStatut({ apprenantId, paiementId: 'abc' }), { statut: 400 });
});

test('statut : paiement EN_ATTENTE : la passerelle est interrogée puis l\'état relu', async (t) => {
  const paiementId = id();
  const lectures = [
    inscriptionDe('EN_ATTENTE', 'EN_ATTENTE_PAIEMENT', paiementId),
    inscriptionDe('CONFIRME', 'ACTIVE', paiementId),
  ];
  t.mock.method(repository, 'trouverInscriptionParPaiement', async () => lectures.shift());
  t.mock.method(passerelle, 'verifier', async () => ({ montant: 20, statut: 'CONFIRME' }));
  t.mock.method(repository, 'confirmerPaiement', async () => ({}));
  t.mock.method(repository, 'trouverFormation', async () => ({ _id: formation._id, titre: formation.titre }));

  const res = await service.lireStatut({ apprenantId, paiementId: String(paiementId) });
  assert.deepStrictEqual(res, {
    paiement: 'CONFIRME', inscription: 'ACTIVE', formationId: String(formation._id), titre: 'Formation test',
  });
});

test('statut : passerelle injoignable : le statut actuel est conservé', async (t) => {
  const paiementId = id();
  t.mock.method(repository, 'trouverInscriptionParPaiement',
    async () => inscriptionDe('EN_ATTENTE', 'EN_ATTENTE_PAIEMENT', paiementId));
  t.mock.method(passerelle, 'verifier', async () => { throw new Error('réseau'); });
  t.mock.method(repository, 'trouverFormation', async () => ({ _id: formation._id, titre: formation.titre }));
  t.mock.method(console, 'error', () => {});

  const res = await service.lireStatut({ apprenantId, paiementId: String(paiementId) });
  assert.deepStrictEqual(res, {
    paiement: 'EN_ATTENTE', inscription: 'EN_ATTENTE_PAIEMENT', formationId: String(formation._id), titre: 'Formation test',
  });
});

test('statut : formation supprimée : le statut est quand même renvoyé, avec un titre vide', async (t) => {
  const paiementId = id();
  t.mock.method(repository, 'trouverInscriptionParPaiement',
    async () => inscriptionDe('CONFIRME', 'ACTIVE', paiementId));
  t.mock.method(repository, 'trouverFormation', async () => null);

  const res = await service.lireStatut({ apprenantId, paiementId: String(paiementId) });
  assert.strictEqual(res.titre, '');
  assert.strictEqual(res.formationId, String(formation._id));
});
