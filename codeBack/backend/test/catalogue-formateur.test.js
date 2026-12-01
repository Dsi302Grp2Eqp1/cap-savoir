const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { Types } = require('mongoose');
const { Formation, Demande, Utilisateur } = require('../src/models');
const app = require('../src/app');
const { signer } = require('../src/utils/jeton');

test('US15 : catalogue personnel, archivage et restauration', async t => {
  const ancienSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'secret-tests-us15-sans-base-reelle';
  const formateur = { _id: new Types.ObjectId(), nom: 'Test', prenom: 'Formateur', roles: ['FORMATEUR'] };
  const autre = { ...formateur, _id: new Types.ObjectId() };
  const apprenant = { ...formateur, _id: new Types.ObjectId(), roles: ['APPRENANT'] };
  const comptes = [formateur, autre, apprenant];
  t.mock.method(Utilisateur, 'findById', id => ({ select: async () => comptes.find(c => String(c._id) === String(id)) }));
  const documents = new Map();
  const ajouter = (statut, proprietaire = formateur) => {
    const doc = new Formation({
      titre: `Cours ${statut}`, description: 'Apprendre', categories: ['Web'], prix: 10,
      image: { nom: 'image.png', format: 'image/png', taille: 50, url: '/image' },
      formateur: proprietaire, statut, chapitres: [], __v: 0,
    });
    documents.set(String(doc._id), doc.toObject());
    return String(doc._id);
  };
  const brouillon = ajouter('BROUILLON');
  const soumise = ajouter('SOUMISE');
  const publiee = ajouter('PUBLIEE');
  const archivee = ajouter('ARCHIVEE');
  const nonPossedee = ajouter('PUBLIEE', autre);
  let modificationEnAttente = false;
  t.mock.method(Demande, 'exists', async () => modificationEnAttente ? { _id: new Types.ObjectId() } : null);
  const correspond = (doc, filtre) =>
    (!filtre._id || String(doc._id) === String(filtre._id)) &&
    (!filtre['formateur._id'] || String(doc.formateur._id) === String(filtre['formateur._id'])) &&
    (!filtre.statut || doc.statut === filtre.statut);
  t.mock.method(Formation, 'findOne', async filtre => {
    const doc = [...documents.values()].find(doc => correspond(doc, filtre));
    return doc ? Formation.hydrate(doc) : null;
  });
  t.mock.method(Formation.prototype, 'save', async function () {
    await this.validate();
    this.__v += 1;
    documents.set(String(this._id), this.toObject());
    return this;
  });
  t.mock.method(Formation, 'find', filtre => {
    let debut = 0;
    const requete = {
      select: () => requete, sort: () => requete,
      skip: valeur => { debut = valeur; return requete; },
      limit: async limite => [...documents.values()].filter(doc => correspond(doc, filtre)).slice(debut, debut + limite).map(({ chapitres, ...resume }) => resume),
    };
    return requete;
  });
  t.mock.method(Formation, 'countDocuments', async filtre => [...documents.values()].filter(doc => correspond(doc, filtre)).length);

  const serveur = app.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(async () => {
    serveur.closeAllConnections();
    await new Promise(resolve => serveur.close(resolve));
    if (ancienSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = ancienSecret;
  });
  const base = `http://127.0.0.1:${serveur.address().port}`;
  async function requete(url = '/api/catalogue-formateur', { methode = 'GET', personne = formateur, statut = 200 } = {}) {
    const reponse = await fetch(base + url, { method: methode, headers: personne ? { Authorization: `Bearer ${signer(personne)}` } : {} });
    const corps = await reponse.json();
    assert.equal(reponse.status, statut, JSON.stringify(corps));
    return corps;
  }
  const archiver = (id, options = {}) => requete(`/api/catalogue-formateur/${id}/archivage`, { methode: 'POST', ...options });
  const restaurer = (id, options = {}) => requete(`/api/catalogue-formateur/${id}/restauration`, { methode: 'POST', ...options });

  await t.test('authentification, rôle, propriétaire et paramètres contrôlés', async () => {
    await requete(undefined, { personne: null, statut: 401 });
    await requete(undefined, { personne: apprenant, statut: 403 });
    await archiver(nonPossedee, { statut: 404 });
    await restaurer(nonPossedee, { statut: 404 });
    await archiver('invalide', { statut: 400 });
    for (const parametre of ['statut=INCONNU', 'page=0', 'page=x', 'limite=51', 'statut[$ne]=ARCHIVEE']) {
      await requete(`/api/catalogue-formateur?${parametre}`, { statut: 400 });
    }
  });
  await t.test('toutes ses formations sont accessibles par pages et filtrables par statut', async () => {
    const resultat = await requete();
    assert.equal(resultat.total, 4);
    assert.equal(resultat.formations.some(f => f._id === nonPossedee), false);
    for (const statut of ['BROUILLON', 'SOUMISE', 'PUBLIEE', 'ARCHIVEE']) {
      const filtre = await requete(`/api/catalogue-formateur?statut=${statut}`);
      assert.equal(filtre.total, 1);
      assert.equal(filtre.formations[0].statut, statut);
    }
    const page1 = await requete('/api/catalogue-formateur?limite=2&page=1');
    const page2 = await requete('/api/catalogue-formateur?limite=2&page=2');
    assert.equal(page1.formations.length, 2);
    assert.equal(new Set([...page1.formations, ...page2.formations].map(f => f._id)).size, 4);
  });
  await t.test('archiver une publiée la retire du catalogue public ; restaurer la republie', async () => {
    const avant = await requete('/api/catalogue');
    assert.ok(avant.formations.some(f => f._id === publiee));
    const resultat = await archiver(publiee);
    assert.equal(resultat.statut, 'ARCHIVEE');
    assert.equal(resultat.statutAvantArchivage, 'PUBLIEE');
    const catalogue = await requete('/api/catalogue');
    assert.equal(catalogue.formations.some(f => f._id === publiee), false);
    const restauree = await restaurer(publiee);
    assert.equal(restauree.statut, 'PUBLIEE');
    assert.equal(restauree.statutAvantArchivage, undefined);
    assert.ok((await requete('/api/catalogue')).formations.some(f => f._id === publiee));
  });
  await t.test('brouillon restauré en brouillon ; archive ancienne jamais publiée automatiquement', async () => {
    await archiver(brouillon);
    assert.equal((await restaurer(brouillon)).statut, 'BROUILLON');
    assert.equal((await restaurer(archivee)).statut, 'BROUILLON');
  });
  await t.test('validation en cours et transitions invalides protégées', async () => {
    await archiver(soumise, { statut: 409 });
    await restaurer(publiee, { statut: 409 });
    modificationEnAttente = true;
    await archiver(publiee, { statut: 409 });
    modificationEnAttente = false;
    await archiver(publiee);
    await archiver(publiee, { statut: 409 });
    assert.equal(documents.get(publiee).statut, 'ARCHIVEE');
  });
});
