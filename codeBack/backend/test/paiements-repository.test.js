// US18 : le repository est le seul à écrire les requêtes MongoDB. Modèles simulés, aucune base.
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const { Inscription } = require('../src/models');
const repository = require('../src/repositories/paiements');

const id = () => new Types.ObjectId();

test('inscription : deux requêtes simultanées (erreur 11000) : l\'inscription est relue', async (t) => {
  let appels = 0;
  t.mock.method(Inscription, 'findOneAndUpdate', async () => {
    appels++;
    if (appels === 1) throw Object.assign(new Error('doublon'), { code: 11000 });
    return { _id: id(), statut: 'EN_ATTENTE_PAIEMENT' };
  });

  await repository.obtenirOuCreerInscription(id(), id());
  assert.strictEqual(appels, 2);
});

test('inscription : toute autre erreur est relancée', async (t) => {
  t.mock.method(Inscription, 'findOneAndUpdate', async () => { throw new Error('boum'); });
  await assert.rejects(repository.obtenirOuCreerInscription(id(), id()), { message: 'boum' });
});

test('confirmer : inscription ACTIVE, uniquement si EN_ATTENTE au même montant', async (t) => {
  const maj = t.mock.method(Inscription, 'updateOne', async () => ({}));

  await repository.confirmerPaiement({ reference: 'cs_ok', montant: 20 });

  const [filtre, modif] = maj.mock.calls[0].arguments;
  assert.deepStrictEqual(filtre, {
    paiements: { $elemMatch: { referenceTransaction: 'cs_ok', statut: 'EN_ATTENTE', montant: 20 } },
  });
  assert.strictEqual(modif.$set.statut, 'ACTIVE');
  assert.strictEqual(modif.$set['paiements.$.statut'], 'CONFIRME');
  assert.ok(modif.$set['paiements.$.datePaiement'] instanceof Date);
});

test('échouer : le paiement passe à ECHOUE, l\'inscription n\'est pas modifiée', async (t) => {
  const maj = t.mock.method(Inscription, 'updateOne', async () => ({}));

  await repository.echouerPaiement({ reference: 'cs_ko', montant: 20 });

  const modif = maj.mock.calls[0].arguments[1];
  assert.strictEqual(modif.$set['paiements.$.statut'], 'ECHOUE');
  assert.strictEqual(modif.$set.statut, undefined);
});

test('ajouter un paiement : $push du paiement et inscription remise en attente', async (t) => {
  const maj = t.mock.method(Inscription, 'updateOne', async () => ({}));
  const inscriptionId = id();
  const paiement = { _id: id(), statut: 'EN_ATTENTE' };

  await repository.ajouterPaiement(inscriptionId, paiement);

  const [filtre, modif] = maj.mock.calls[0].arguments;
  assert.deepStrictEqual(filtre, { _id: inscriptionId });
  assert.strictEqual(modif.$set.statut, 'EN_ATTENTE_PAIEMENT');
  assert.strictEqual(modif.$push.paiements, paiement);
});
