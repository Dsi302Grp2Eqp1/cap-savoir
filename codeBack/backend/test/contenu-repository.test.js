// US19 : le repository est le seul à écrire les requêtes MongoDB. Modèles simulés, aucune base.
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const { Formation, Inscription } = require('../src/models');
const repository = require('../src/repositories/contenu');

const id = () => new Types.ObjectId();
const lean = (valeur) => () => ({ lean: async () => valeur });

test('inscription : seule une inscription ACTIVE de cet apprenant pour cette formation', async (t) => {
  const lecture = t.mock.method(Inscription, 'findOne', lean({ statut: 'ACTIVE' }));
  const apprenantId = String(id());
  const formationId = String(id());

  await repository.trouverInscriptionActive(apprenantId, formationId);

  assert.deepStrictEqual(lecture.mock.calls[0].arguments[0], { apprenantId, formationId, statut: 'ACTIVE' });
});

test('formation : lue par identifiant', async (t) => {
  const lecture = t.mock.method(Formation, 'findById', lean({ titre: 'F' }));
  const formationId = String(id());

  const res = await repository.trouverFormation(formationId);

  assert.strictEqual(lecture.mock.calls[0].arguments[0], formationId);
  assert.strictEqual(res.titre, 'F');
});
