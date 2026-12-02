// « Mes certificats » : liste des certificats de l'apprenant connecté.
// Repository, modèles et session simulés : aucune base, aucun serveur MongoDB.
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const { Certificat, Formation } = require('../src/models');
const repository = require('../src/repositories/certificats');
const utilisateurs = require('../src/repositories/utilisateurs');
const service = require('../src/services/certificats');
const mapper = require('../src/dto/certificat');
const jeton = require('../src/utils/jeton');
const app = require('../src/app');

const id = () => new Types.ObjectId();
const apprenantId = String(id());
const formationA = id();
const formationB = id();

const certificatRecent = {
  _id: id(), apprenantId, formationId: formationA, identifiantUnique: 'CS-AAAAAAAAAA',
  dateDelivrance: new Date('2026-12-02'), codeQR: 'http://x/verifier/CS-AAAAAAAAAA',
};
const certificatAncien = {
  _id: id(), apprenantId, formationId: formationB, identifiantUnique: 'CS-BBBBBBBBBB',
  dateDelivrance: new Date('2026-11-01'), codeQR: 'http://x/verifier/CS-BBBBBBBBBB',
};

// ─── Mapper ──────────────────────────────────────────────────────────────────

test('demande de liste : apprenant du jeton, body, URL et paramètres ignorés', () => {
  const req = {
    utilisateur: { _id: 'abc123', roles: ['APPRENANT'], motDePasse: 'secret' },
    body: { apprenantId: 'pirate' },
    query: { apprenantId: 'pirate' },
    params: { apprenantId: 'pirate' },
  };
  assert.deepStrictEqual(mapper.versDemandeListe(req), { apprenantId: 'abc123' });
});

test('DTO de liste : identifiant, formation, titre, date, lien ; rien d\'interne', () => {
  const dto = mapper.versListeCertificatsDto(
    [certificatRecent],
    [{ _id: formationA, titre: 'Node.js', prix: 49 }],
  );
  assert.deepStrictEqual(dto, [{
    identifiant: 'CS-AAAAAAAAAA',
    formationId: String(formationA),
    dateDelivrance: certificatRecent.dateDelivrance,
    lienVerification: 'http://x/verifier/CS-AAAAAAAAAA',
    titre: 'Node.js',
  }]);
});

test('DTO de liste : un certificat dont la formation n\'existe plus n\'est pas listé', () => {
  const dto = mapper.versListeCertificatsDto(
    [certificatRecent, certificatAncien],
    [{ _id: formationB, titre: 'MongoDB' }],
  );
  assert.deepStrictEqual(dto.map((c) => c.identifiant), ['CS-BBBBBBBBBB']);
});

// ─── Service ─────────────────────────────────────────────────────────────────

test('service : aucun certificat → liste vide, formations non interrogées', async (t) => {
  const lister = t.mock.method(repository, 'listerParApprenant', async () => []);
  const titres = t.mock.method(repository, 'trouverFormationsParIds', async () => []);

  assert.deepStrictEqual(await service.lister({ apprenantId }), []);
  assert.deepStrictEqual(lister.mock.calls[0].arguments, [apprenantId]);
  assert.strictEqual(titres.mock.callCount(), 0);
});

test('service : l\'ordre du repository est conservé et les titres sont ajoutés', async (t) => {
  t.mock.method(repository, 'listerParApprenant', async () => [certificatRecent, certificatAncien]);
  const titres = t.mock.method(repository, 'trouverFormationsParIds', async () => [
    { _id: formationB, titre: 'MongoDB' },
    { _id: formationA, titre: 'Node.js' },
  ]);

  const liste = await service.lister({ apprenantId });

  assert.deepStrictEqual(liste.map((c) => [c.identifiant, c.titre]), [
    ['CS-AAAAAAAAAA', 'Node.js'],
    ['CS-BBBBBBBBBB', 'MongoDB'],
  ]);
  assert.strictEqual(titres.mock.callCount(), 1);
  assert.deepStrictEqual(titres.mock.calls[0].arguments, [[formationA, formationB]]);
});

// ─── Repository ──────────────────────────────────────────────────────────────

test('repository : certificats de l\'apprenant uniquement, du plus récent au plus ancien', async (t) => {
  const appels = {};
  const requete = {
    sort(tri) { appels.tri = tri; return this; },
    select(champs) { appels.champs = champs; return this; },
    lean: async () => [certificatAncien, certificatRecent],
  };
  const find = t.mock.method(Certificat, 'find', (filtre) => { appels.filtre = filtre; return requete; });

  assert.deepStrictEqual(await repository.listerParApprenant(apprenantId), [certificatRecent, certificatAncien]);
  assert.strictEqual(find.mock.callCount(), 1);
  assert.deepStrictEqual(appels.filtre, { apprenantId });
  assert.strictEqual(appels.tri, undefined); // pas de tri côté base (Cosmos DB)
  assert.strictEqual(appels.champs, 'identifiantUnique formationId dateDelivrance codeQR');
});

test('repository : titres des formations demandés en une seule requête', async (t) => {
  const appels = {};
  const requete = {
    select(champs) { appels.champs = champs; return this; },
    lean: async () => [{ _id: formationA, titre: 'Node.js' }],
  };
  t.mock.method(Formation, 'find', (filtre) => { appels.filtre = filtre; return requete; });

  await repository.trouverFormationsParIds([formationA, formationB]);
  assert.deepStrictEqual(appels.filtre, { _id: { $in: [formationA, formationB] } });
  assert.strictEqual(appels.champs, 'titre');
});

// ─── Route GET /api/certificats ──────────────────────────────────────────────

async function avecServeur(fn) {
  const server = app.listen(0);
  try { await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { server.close(); }
}

test('route : 401 sans connexion, 403 pour un formateur, 200 pour un apprenant', async (t) => {
  const ancienSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'secret-de-test-uniquement';
  t.after(() => {
    if (ancienSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = ancienSecret;
  });

  const apprenant = {
    _id: new Types.ObjectId(apprenantId), nom: 'Ben Ali', prenom: 'Sara',
    roles: ['APPRENANT'], versionJeton: 0,
  };
  const formateur = { ...apprenant, _id: id(), roles: ['FORMATEUR'] };
  const comptes = [apprenant, formateur];
  t.mock.method(utilisateurs, 'trouverPourSession', async (idUtilisateur) =>
    comptes.find((u) => String(u._id) === String(idUtilisateur)) ?? null);
  const lister = t.mock.method(repository, 'listerParApprenant', async () => [certificatRecent]);
  t.mock.method(repository, 'trouverFormationsParIds', async () => [{ _id: formationA, titre: 'Node.js' }]);

  await avecServeur(async (base) => {
    const entete = (personne) => ({ headers: { Authorization: `Bearer ${jeton.signer(personne)}` } });

    assert.strictEqual((await fetch(`${base}/api/certificats`)).status, 401);
    assert.strictEqual((await fetch(`${base}/api/certificats`, entete(formateur))).status, 403);
    assert.strictEqual(lister.mock.callCount(), 0);

    const reponse = await fetch(`${base}/api/certificats`, entete(apprenant));
    assert.strictEqual(reponse.status, 200);
    const corps = await reponse.json();
    assert.strictEqual(corps.length, 1);
    assert.strictEqual(corps[0].identifiant, 'CS-AAAAAAAAAA');
    assert.strictEqual(corps[0].titre, 'Node.js');
    assert.deepStrictEqual(Object.keys(corps[0]).sort(),
      ['dateDelivrance', 'formationId', 'identifiant', 'lienVerification', 'titre']);
    assert.deepStrictEqual(lister.mock.calls[0].arguments, [apprenantId]);
  });
});
