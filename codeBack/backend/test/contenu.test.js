// US19 : tests du service d'accès au contenu (repository simulé, aucune base).
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const repository = require('../src/repositories/contenu');
const service = require('../src/services/contenu');

const id = () => new Types.ObjectId();
const apprenantId = String(id());

test('contenu : identifiant invalide : 400, aucune lecture en base', async (t) => {
  const lecture = t.mock.method(repository, 'trouverInscriptionActive', async () => null);
  await assert.rejects(service.lireContenu({ apprenantId, formationId: 'pas-un-id' }), { statut: 400 });
  await assert.rejects(service.lireContenu({ apprenantId, formationId: '' }), { statut: 400 });
  assert.strictEqual(lecture.mock.callCount(), 0);
});

test('contenu : sans inscription ACTIVE : 403, la formation n\'est pas lue', async (t) => {
  const lecture = t.mock.method(repository, 'trouverInscriptionActive', async () => null);
  const formation = t.mock.method(repository, 'trouverFormation', async () => ({}));
  const formationId = String(id());

  await assert.rejects(service.lireContenu({ apprenantId, formationId }), { statut: 403 });

  assert.deepStrictEqual(lecture.mock.calls[0].arguments, [apprenantId, formationId]);
  assert.strictEqual(formation.mock.callCount(), 0);
});

test('contenu : inscription ACTIVE mais formation supprimée : 404', async (t) => {
  t.mock.method(repository, 'trouverInscriptionActive', async () => ({ statut: 'ACTIVE' }));
  t.mock.method(repository, 'trouverFormation', async () => null);
  await assert.rejects(service.lireContenu({ apprenantId, formationId: String(id()) }), { statut: 404 });
});

test('contenu : chapitres et ressources triés, sans le fichier', async (t) => {
  const formation = {
    _id: id(),
    titre: 'Formation test',
    chapitres: [
      { _id: id(), titre: 'B', ordre: 2, ressources: [] },
      {
        _id: id(), titre: 'A', description: 'd', ordre: 1,
        ressources: [
          { _id: id(), titre: 'R2', type: 'PDF', ordre: 2, contenu: { url: 'secret' } },
          { _id: id(), titre: 'R1', type: 'VIDEO', ordre: 1, contenu: { url: 'secret' } },
        ],
      },
    ],
  };
  t.mock.method(repository, 'trouverInscriptionActive', async () => ({ statut: 'ACTIVE' }));
  t.mock.method(repository, 'trouverFormation', async () => formation);

  const res = await service.lireContenu({ apprenantId, formationId: String(formation._id) });

  assert.deepStrictEqual(res.chapitres.map((c) => c.titre), ['A', 'B']);
  assert.deepStrictEqual(res.chapitres[0].ressources.map((r) => r.titre), ['R1', 'R2']);
  assert.strictEqual(res.chapitres[0].ressources[0].contenu, undefined);
});
