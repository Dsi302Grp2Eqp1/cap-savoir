const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { enregistrer, retrouver } = require('../src/services/fichiers');
const { auditer } = require('../scripts/auditer-fichiers');

const proprietaire = '0123456789abcdef01234567';
const texte = { originalname: 'cours.txt', buffer: Buffer.from('Un cours\n\tavec plusieurs lignes.\r\n'), size: 35 };

test('stockage des fichiers : écritures et chemins sans base de données', async t => {
  const ancien = process.env.UPLOAD_DIR;
  const repertoire = await fs.mkdtemp(path.join(os.tmpdir(), 'capsavoir-stockage-'));
  process.env.UPLOAD_DIR = repertoire;
  t.after(async () => {
    if (ancien === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = ancien;
    await fs.rm(repertoire, { recursive: true, force: true });
  });
  const dossier = path.join(repertoire, proprietaire);

  await t.test('publication atomique du contenu et du JSON ; espaces et sauts de ligne', async () => {
    const metadata = await enregistrer(proprietaire, 'TEXTE', texte);
    const resultat = await retrouver(proprietaire, metadata.url, 'TEXTE');
    assert.deepEqual(resultat.metadata, metadata);
    assert.deepEqual(await fs.readFile(resultat.chemin), texte.buffer);
    assert.equal(path.basename(path.dirname(resultat.chemin)), `${metadata.url.split('/').at(-1)}.d`);
    assert.deepEqual(await auditer(repertoire), []);
    await assert.rejects(enregistrer(proprietaire, 'TEXTE', {
      ...texte, buffer: Buffer.from(' \n\r\t '),
    }), { statut: 400 });
  });

  for (const operation of ['writeFile', 'rename']) {
    await t.test(`échec ${operation} : aucun fichier publié ni temporaire restant`, async st => {
      const avant = await fs.readdir(dossier);
      const originale = fs[operation];
      st.mock.method(fs, operation, async (...args) => {
        // Pour writeFile, on échoue après l'écriture du binaire.
        if (operation === 'rename' || path.basename(args[0]) === 'metadata.json') {
          throw Object.assign(new Error('écriture refusée (simulation)'), { code: 'EACCES' });
        }
        return originale(...args);
      });
      await assert.rejects(enregistrer(proprietaire, 'TEXTE', texte), { code: 'EACCES' });
      assert.deepEqual(await fs.readdir(dossier), avant);
      assert.deepEqual(await auditer(repertoire), []);
    });
  }

  await t.test('UPLOAD_DIR non accessible : erreur de permission propagée sans écriture', async st => {
    st.mock.method(fs, 'mkdir', async () => {
      throw Object.assign(new Error('permission refusée (simulation)'), { code: 'EACCES' });
    });
    await assert.rejects(enregistrer(proprietaire, 'TEXTE', texte), { code: 'EACCES' });
    assert.deepEqual(await auditer(repertoire), []);
  });

  await t.test('traversée de chemin et mauvais propriétaire refusés avant la lecture', async st => {
    const lecture = st.mock.method(fs, 'readFile', () => { throw new Error('lecture interdite'); });
    const id = `${randomUUID()}.txt`;
    for (const [utilisateur, url] of [
      [proprietaire, `/api/fichiers/${proprietaire}/../../secret.txt`],
      [proprietaire, `/api/fichiers/${proprietaire}/..\\secret.txt`],
      [proprietaire, `/api/fichiers/${proprietaire}/%2e%2e%2fsecret.txt`],
      ['..', `/api/fichiers/../${id}`],
      [proprietaire, `/api/fichiers/aaaaaaaaaaaaaaaaaaaaaaaa/${id}`],
    ]) {
      await assert.rejects(retrouver(utilisateur, url), { statut: 400 });
    }
    assert.equal(lecture.mock.callCount(), 0);
  });

  await t.test('anciens fichiers conservés et lisibles sans migration', async () => {
    const id = `${randomUUID()}.txt`;
    const metadata = { nom: 'ancien.txt', format: 'text/plain', taille: 6, url: `/api/fichiers/${proprietaire}/${id}` };
    await fs.writeFile(path.join(dossier, id), 'ancien');
    await fs.writeFile(path.join(dossier, `${id}.json`), JSON.stringify(metadata));
    const resultat = await retrouver(proprietaire, metadata.url, 'TEXTE');
    assert.equal(await fs.readFile(resultat.chemin, 'utf8'), 'ancien');
    assert.deepEqual(resultat.metadata, metadata);
    assert.deepEqual(await auditer(repertoire), []);
  });

  await t.test('audit : signale les téléversements interrompus sans rien supprimer', async () => {
    const interrompu = await fs.mkdtemp(path.join(dossier, '.upload-'));
    await fs.writeFile(path.join(interrompu, 'contenu'), 'interrompu');
    const orphelin = path.join(dossier, `${randomUUID()}.txt`);
    await fs.writeFile(orphelin, 'orphelin');
    const anomalies = await auditer(repertoire);
    assert.equal(anomalies.length, 2);
    assert.match(anomalies.map(a => a.raison).join(' '), /interrompu/);
    assert.equal(await fs.readFile(orphelin, 'utf8'), 'orphelin');
    assert.equal(await fs.readFile(path.join(interrompu, 'contenu'), 'utf8'), 'interrompu');
    await assert.rejects(retrouver(proprietaire, `/api/fichiers/${proprietaire}/${path.basename(interrompu)}`), { statut: 400 });
  });
});
