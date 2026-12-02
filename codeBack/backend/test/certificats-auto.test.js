// US30 automatique : détection de l'événement, délivrance sans toucher aux autres modules.
const { test } = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { Types } = require('mongoose');
const repository = require('../src/repositories/certificats');
const service = require('../src/services/certificats');
const mapper = require('../src/dto/certificat');
const certificatAutomatique = require('../src/middlewares/certificats-auto');

const apprenantId = String(new Types.ObjectId());
const formationId = new Types.ObjectId();
const chapitreId = String(new Types.ObjectId());
const utilisateur = { _id: apprenantId };

test('DTO : reconnaît chapitre terminé et tentative de quiz, ignore le reste', () => {
  const base = { method: 'POST', utilisateur };
  assert.deepStrictEqual(
    mapper.versEvenementProgression({ ...base, originalUrl: `/api/contenu/${formationId}/chapitres/${chapitreId}/terminaison` }),
    { apprenantId, type: 'chapitre', id: chapitreId },
  );
  assert.strictEqual(mapper.versEvenementProgression({ ...base, originalUrl: '/api/quiz/q1/tentatives?x=1' }).type, 'quiz');
  assert.strictEqual(mapper.versEvenementProgression({ ...base, originalUrl: '/api/formations' }), null);
  assert.strictEqual(mapper.versEvenementProgression({ method: 'GET', utilisateur, originalUrl: '/api/quiz/q1/tentatives' }), null);
  assert.strictEqual(mapper.versEvenementProgression({ method: 'POST', originalUrl: '/api/quiz/q1/tentatives' }), null);
});

test('service : conditions incomplètes (409) ignorées, formation inconnue ignorée', async (t) => {
  t.mock.method(repository, 'trouverFormationIdParChapitre', async () => formationId);
  t.mock.method(repository, 'trouverCertificat', async () => null);
  t.mock.method(repository, 'trouverInscriptionActive', async () => ({ apprenantId, chapitresConsultes: [] }));
  t.mock.method(repository, 'trouverFormation', async () => ({
    _id: formationId, titre: 'Node.js', chapitres: [{ _id: new Types.ObjectId(), titre: 'Intro' }],
  }));
  t.mock.method(repository, 'trouverQuizFormation', async () => []);
  const creer = t.mock.method(repository, 'creerCertificat', async (d) => d);
  assert.strictEqual(await service.delivrerApresProgression({ apprenantId, type: 'chapitre', id: chapitreId }), null);
  assert.strictEqual(creer.mock.callCount(), 0);

  repository.trouverFormationIdParChapitre.mock.mockImplementation(async () => null);
  assert.strictEqual(await service.delivrerApresProgression({ apprenantId, type: 'chapitre', id: chapitreId }), null);
  assert.strictEqual(await service.delivrerApresProgression({ apprenantId, type: 'chapitre', id: 'abc' }), null);
});

test('middleware : déclenche sur 2xx seulement', async (t) => {
  const appel = t.mock.method(service, 'delivrerApresProgression', async () => null);
  const lancer = (statusCode) => {
    const res = new EventEmitter();
    res.statusCode = statusCode;
    const req = { method: 'POST', utilisateur, originalUrl: `/api/quiz/${chapitreId}/tentatives` };
    certificatAutomatique(req, res, () => {});
    res.emit('finish');
  };
  lancer(400);
  assert.strictEqual(appel.mock.callCount(), 0);
  lancer(201);
  assert.strictEqual(appel.mock.callCount(), 1);
});

// Garde-fou : le motif d'URL du mapper est comparé aux VRAIES routes du module contenu.
// Si la route « terminer un chapitre » est renommée, ce test échoue au lieu de laisser
// le certificat automatique s'arrêter sans bruit.
test('DTO : exactement une vraie route POST de chapitre déclenche la délivrance (la terminaison)', () => {
  const routes = require('../src/routes/contenu').stack
    .filter((couche) => couche.route && couche.route.methods.post
      && couche.route.path.includes('/chapitres/:chapitreId/'))
    .map((couche) => couche.route.path);
  assert.ok(routes.length >= 2, `routes de chapitre introuvables : ${JSON.stringify(routes)}`);

  const reconnues = routes.filter((chemin) => {
    const url = `/api/contenu${chemin.replace(':formationId', String(formationId)).replace(':chapitreId', chapitreId)}`;
    const evenement = mapper.versEvenementProgression({ method: 'POST', utilisateur, originalUrl: url });
    return evenement && evenement.type === 'chapitre' && evenement.id === chapitreId;
  });

  assert.strictEqual(reconnues.length, 1,
    `une seule route doit déclencher la délivrance ; routes : ${JSON.stringify(routes)}, reconnues : ${JSON.stringify(reconnues)}`);
  assert.ok(reconnues[0].endsWith('/terminaison'), `route reconnue inattendue : ${reconnues[0]}`);
});
