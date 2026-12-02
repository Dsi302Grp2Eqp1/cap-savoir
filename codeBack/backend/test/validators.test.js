// US18 / US19 / US30 / US31 / US32 : validators express-validator (aucune base, aucun service).
// Chaque route de test n'a qu'un contrôleur factice : il répond 200 si la validation a laissé passer.
const { test } = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const express = require('express');
const { Types } = require('mongoose');
const erreurs = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  let statut = err.statut || 500;
  let message = err.message;
  if (err.type === 'entity.parse.failed' || err.name === 'ValidationError' || err.name === 'CastError') {
    statut = 400;
    message = 'Données invalides.';
  }
  if (err.type === 'entity.too.large') {
    statut = 413;
    message = 'Requête trop volumineuse.';
  }
  if (statut === 500) message = 'Erreur interne du serveur.';
  res.status(statut).json({ erreur: message });
};
const paiements = require('../src/validators/paiements');
const contenu = require('../src/validators/contenu');
const certificats = require('../src/validators/certificats');

const ok = (req, res) => res.json({ ok: true });

async function demarrer(t) {
  const app = express();
  app.use(express.json());
  app.post('/checkout', paiements.checkout, ok);
  app.get('/paiements/:paiementId/statut', paiements.statut, ok);
  app.get('/contenu/:formationId', contenu.contenu, ok);
  app.post('/certificats/formations/:formationId', certificats.delivrance, ok);
  app.get('/certificats/:identifiant/pdf', certificats.telechargement, ok);
  app.get('/certificats/verification/:identifiant', certificats.verification, ok);
  app.use(erreurs);
  const serveur = app.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(() => { serveur.closeAllConnections(); serveur.close(); });
  const base = `http://127.0.0.1:${serveur.address().port}`;
  return async (methode, chemin, corps) => {
    const r = await fetch(base + chemin, {
      method: methode,
      headers: { 'Content-Type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
    return { statut: r.status, corps: await r.json() };
  };
}

const id = () => String(new Types.ObjectId());

test('US18 checkout : formationId valide accepté, absent / non texte / mal formé : 400', async (t) => {
  const appeler = await demarrer(t);
  assert.strictEqual((await appeler('POST', '/checkout', { formationId: id() })).statut, 200);
  for (const corps of [{}, { formationId: '' }, { formationId: 'abc' }, { formationId: { $ne: 1 } }, { formationId: [id()] }]) {
    const r = await appeler('POST', '/checkout', corps);
    assert.strictEqual(r.statut, 400, JSON.stringify(corps));
    assert.strictEqual(r.corps.erreur, 'Identifiant invalide.');
  }
});

test('US18 statut : paiementId valide accepté, mal formé : 400', async (t) => {
  const appeler = await demarrer(t);
  assert.strictEqual((await appeler('GET', `/paiements/${id()}/statut`)).statut, 200);
  const r = await appeler('GET', '/paiements/pas-un-id/statut');
  assert.strictEqual(r.statut, 400);
  assert.strictEqual(r.corps.erreur, 'Identifiant invalide.');
});

test('US19 contenu : formationId valide accepté, mal formé : 400', async (t) => {
  const appeler = await demarrer(t);
  assert.strictEqual((await appeler('GET', `/contenu/${id()}`)).statut, 200);
  const r = await appeler('GET', '/contenu/pas-un-id');
  assert.strictEqual(r.statut, 400);
  assert.strictEqual(r.corps.erreur, 'Identifiant invalide.');
});

test('US30 délivrance : formationId valide accepté, mal formé : 400', async (t) => {
  const appeler = await demarrer(t);
  assert.strictEqual((await appeler('POST', `/certificats/formations/${id()}`)).statut, 200);
  assert.strictEqual((await appeler('POST', '/certificats/formations/abc')).statut, 400);
});

test('US31 téléchargement : CS- + 10 caractères hexadécimaux (casse libre), sinon 400', async (t) => {
  const appeler = await demarrer(t);
  assert.strictEqual((await appeler('GET', '/certificats/CS-A1B2C3D4E5/pdf')).statut, 200);
  assert.strictEqual((await appeler('GET', '/certificats/cs-a1b2c3d4e5/pdf')).statut, 200);
  for (const mauvais of ['CS-123', 'XX-A1B2C3D4E5', 'CS-A1B2C3D4EZ', 'CS-A1B2C3D4E5F']) {
    const r = await appeler('GET', `/certificats/${mauvais}/pdf`);
    assert.strictEqual(r.statut, 400, mauvais);
    assert.strictEqual(r.corps.erreur, 'Identifiant de certificat invalide.');
  }
});

test('US32 vérification publique : mal formé laissé au service (« invalide »), valeur absurde : 400', async (t) => {
  const appeler = await demarrer(t);
  assert.strictEqual((await appeler('GET', '/certificats/verification/CS-A1B2C3D4E5')).statut, 200);
  assert.strictEqual((await appeler('GET', '/certificats/verification/nimporte-quoi')).statut, 200);
  const r = await appeler('GET', `/certificats/verification/${'A'.repeat(101)}`);
  assert.strictEqual(r.statut, 400);
});
