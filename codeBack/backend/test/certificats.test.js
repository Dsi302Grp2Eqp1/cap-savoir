// US30 / US31 / US32 : service certificats, repository simulé.
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const repository = require('../src/repositories/certificats');
const service = require('../src/services/certificats');

const apprenantId = String(new Types.ObjectId());
const formationId = String(new Types.ObjectId());
const chapitreId = new Types.ObjectId();
const quizId = new Types.ObjectId();

const formation = { _id: formationId, titre: 'Node.js', chapitres: [{ _id: chapitreId, titre: 'Intro' }] };
const inscriptionOk = {
  apprenantId,
  chapitresConsultes: [{ chapitreId, dateTerminaison: new Date() }],
};

function simuler(t, { inscription = inscriptionOk, valides = [{ quizId }] } = {}) {
  t.mock.method(repository, 'trouverCertificat', async () => null);
  t.mock.method(repository, 'trouverInscriptionActive', async () => inscription);
  t.mock.method(repository, 'trouverFormation', async () => formation);
  t.mock.method(repository, 'trouverQuizFormation', async () => [{ _id: quizId, titre: 'Quiz 1' }]);
  t.mock.method(repository, 'trouverQuizValides', async () => valides);
}

test('US30 : conditions remplies → certificat créé avec identifiant et lien', async (t) => {
  simuler(t);
  const creer = t.mock.method(repository, 'creerCertificat', async (d) => ({ ...d, formationId }));

  const { certificat, cree } = await service.delivrer({ apprenantId, formationId });

  assert.strictEqual(cree, true);
  assert.match(certificat.identifiant, /^CS-[0-9A-F]{10}$/);
  assert.ok(certificat.lienVerification.endsWith(`/verifier/${certificat.identifiant}`));
  assert.strictEqual(creer.mock.callCount(), 1);
});

test('US30 : quiz non validé → 409, rien créé', async (t) => {
  simuler(t, { valides: [] });
  const creer = t.mock.method(repository, 'creerCertificat', async (d) => d);

  await assert.rejects(service.delivrer({ apprenantId, formationId }), (err) => {
    assert.strictEqual(err.statut, 409);
    assert.deepStrictEqual(err.manques, ['Quiz non validé : Quiz 1']);
    return true;
  });
  assert.strictEqual(creer.mock.callCount(), 0);
});

test('US30 : chapitre non terminé → 409', async (t) => {
  simuler(t, { inscription: { apprenantId, chapitresConsultes: [] } });
  await assert.rejects(service.delivrer({ apprenantId, formationId }), { statut: 409 });
});

test('US30 : certificat déjà délivré → renvoyé sans doublon', async (t) => {
  t.mock.method(repository, 'trouverCertificat', async () => ({
    identifiantUnique: 'CS-AAAAAAAAAA', formationId, dateDelivrance: new Date(), codeQR: 'http://x',
  }));
  const { cree } = await service.delivrer({ apprenantId, formationId });
  assert.strictEqual(cree, false);
});

test('US30 : pas d’inscription active → 403 ; id invalide → 400', async (t) => {
  simuler(t, { inscription: null });
  await assert.rejects(service.delivrer({ apprenantId, formationId }), { statut: 403 });
  await assert.rejects(service.delivrer({ apprenantId, formationId: 'abc' }), { statut: 400 });
});

test('US31 : PDF généré pour le propriétaire, 403 pour un autre', async (t) => {
  const cert = { identifiantUnique: 'CS-AAAAAAAAAA', apprenantId, formationId, dateDelivrance: new Date(), codeQR: 'http://x/verifier/CS-AAAAAAAAAA' };
  t.mock.method(repository, 'trouverParIdentifiant', async () => cert);
  t.mock.method(repository, 'trouverApprenant', async () => ({ nom: 'Ben Salah', prenom: 'Ghofrane' }));
  t.mock.method(repository, 'trouverFormation', async () => formation);

  const { contenu, nomFichier } = await service.telecharger({ apprenantId, identifiant: 'CS-AAAAAAAAAA' });
  assert.strictEqual(contenu.subarray(0, 4).toString(), '%PDF');
  assert.strictEqual(nomFichier, 'certificat-CS-AAAAAAAAAA.pdf');

  await assert.rejects(
    service.telecharger({ apprenantId: String(new Types.ObjectId()), identifiant: 'CS-AAAAAAAAAA' }),
    { statut: 403 },
  );
});

test('US32 : identifiant inconnu ou mal formé → invalide ; valide → nom, formation, date', async (t) => {
  assert.deepStrictEqual(await service.verifier({ identifiant: 'N-IMPORTE-QUOI' }), { valide: false, message: 'Certificat invalide' });

  t.mock.method(repository, 'trouverParIdentifiant', async (id) => (id === 'CS-AAAAAAAAAA'
    ? { identifiantUnique: id, apprenantId, formationId, dateDelivrance: new Date('2026-12-01') } : null));
  t.mock.method(repository, 'trouverApprenant', async () => ({ nom: 'Ben Salah', prenom: 'Ghofrane' }));
  t.mock.method(repository, 'trouverFormation', async () => formation);

  assert.strictEqual((await service.verifier({ identifiant: 'CS-BBBBBBBBBB' })).valide, false);
  const ok = await service.verifier({ identifiant: 'CS-AAAAAAAAAA' });
  assert.strictEqual(ok.valide, true);
  assert.strictEqual(ok.formation, 'Node.js');
});
