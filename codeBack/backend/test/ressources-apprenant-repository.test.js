// US21 : le repository vise le bon chapitre par arrayFilters, jamais par un « $ » simple.
// Régression : avec paiements et chapitresConsultes dans le même filtre, « $ » prenait la
// position du paiement CONFIRME et écrivait dans une mauvaise entrée (dateTerminaison restait null).
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const { Inscription } = require('../src/models');
const repository = require('../src/repositories/ressources-apprenant');

const id = () => new Types.ObjectId();
const inscription = () => ({ _id: id(), apprenantId: id(), formationId: id() });

test('terminer : écrit dans l\'élément du chapitre (arrayFilters), pas par position', async (t) => {
  const maj = t.mock.method(Inscription, 'updateOne', async () => ({}));
  const chapitreId = String(id());
  const date = new Date();

  await repository.marquerTermineSiNecessaire(inscription(), chapitreId, date);

  const [filtre, modif, options] = maj.mock.calls[0].arguments;
  assert.deepStrictEqual(Object.keys(modif.$set), ['chapitresConsultes.$[c].dateTerminaison']);
  assert.strictEqual(modif.$set['chapitresConsultes.$[c].dateTerminaison'], date);
  assert.deepStrictEqual(options.arrayFilters, [{ 'c.chapitreId': chapitreId, 'c.dateTerminaison': null }]);
  assert.deepStrictEqual(filtre.chapitresConsultes, { $elemMatch: { chapitreId, dateTerminaison: null } });
  assert.strictEqual(JSON.stringify(modif).includes('.$.'), false);
});

test('consultation : $max sur l\'élément du chapitre (arrayFilters), pas par position', async (t) => {
  const maj = t.mock.method(Inscription, 'findOneAndUpdate', () => ({ lean: async () => ({}) }));
  const chapitreId = String(id());
  const date = new Date();

  await repository.actualiserConsultation(inscription(), chapitreId, date);

  const [filtre, modif, options] = maj.mock.calls[0].arguments;
  assert.deepStrictEqual(Object.keys(modif.$max), ['chapitresConsultes.$[c].dateDerniereConsultation']);
  assert.deepStrictEqual(options.arrayFilters, [{ 'c.chapitreId': chapitreId }]);
  assert.strictEqual(options.new, true);
  assert.strictEqual(filtre['chapitresConsultes.chapitreId'], chapitreId);
  assert.strictEqual(JSON.stringify(modif).includes('.$.'), false);
});
