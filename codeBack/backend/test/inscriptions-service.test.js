// Inscription à une formation (services/inscriptions.js), base simulée.
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const { Formation, Inscription } = require('../src/models');
const service = require('../src/services/inscriptions');

const apprenantId = new Types.ObjectId();
const formationId = String(new Types.ObjectId());

test('formation payante : inscription en attente de paiement', async (t) => {
  t.mock.method(Formation, 'findOne', async () => ({ _id: formationId, prix: 30 }));
  t.mock.method(Inscription, 'findOne', async () => null);
  const creer = t.mock.method(Inscription, 'create', async (doc) => doc);

  const inscription = await service.inscrire(apprenantId, formationId);

  assert.strictEqual(inscription.statut, 'EN_ATTENTE_PAIEMENT');
  assert.strictEqual(creer.mock.callCount(), 1);
});

test('formation gratuite : accès ouvert tout de suite', async (t) => {
  t.mock.method(Formation, 'findOne', async () => ({ _id: formationId, prix: 0 }));
  t.mock.method(Inscription, 'findOne', async () => null);
  t.mock.method(Inscription, 'create', async (doc) => doc);

  const inscription = await service.inscrire(apprenantId, formationId);

  assert.strictEqual(inscription.statut, 'ACTIVE');
});

test('déjà inscrit : 409', async (t) => {
  t.mock.method(Formation, 'findOne', async () => ({ _id: formationId, prix: 30 }));
  t.mock.method(Inscription, 'findOne', async () => ({ statut: 'EN_ATTENTE_PAIEMENT' }));

  await assert.rejects(service.inscrire(apprenantId, formationId), { statut: 409 });
});

test('mes formations : triées de la plus récente à la plus ancienne, sans tri côté base', async (t) => {
  const ancienne = { _id: new Types.ObjectId(), formationId: new Types.ObjectId(), statut: 'ACTIVE', dateInscription: new Date('2026-01-01') };
  const recente = { _id: new Types.ObjectId(), formationId: new Types.ObjectId(), statut: 'EN_ATTENTE_PAIEMENT', dateInscription: new Date('2026-06-01') };
  t.mock.method(Inscription, 'find', async () => [ancienne, recente]);
  t.mock.method(Formation, 'find', () => ({
    select: async () => [
      { _id: ancienne.formationId, titre: 'Ancienne', prix: 10, chapitres: [] },
      { _id: recente.formationId, titre: 'Récente', prix: 20, chapitres: [] },
    ],
  }));

  const liste = await service.mesInscriptions(apprenantId);

  assert.deepStrictEqual(liste.map((f) => f.titre), ['Récente', 'Ancienne']);
});
