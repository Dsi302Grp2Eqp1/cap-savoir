const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Types } = require('mongoose');
const { Formation, Inscription, Utilisateur, Quiz } = require('../src/models');
const fichiers = require('../src/services/fichiers');
const certificats = require('../src/repositories/certificats');
const { signer } = require('../src/utils/jeton');
const app = require('../src/app');

test('US21 : accès payé, lecture des fichiers et progression des chapitres', async t => {
  const ancienSecret = process.env.JWT_SECRET;
  const ancienDossier = process.env.UPLOAD_DIR;
  const repertoire = await fs.mkdtemp(path.join(os.tmpdir(), 'capsavoir-us21-'));
  process.env.UPLOAD_DIR = repertoire;
  process.env.JWT_SECRET = 'secret-tests-us21-sans-base-reelle';
  const apprenant = { _id: new Types.ObjectId(), nom: 'Test', prenom: 'Apprenant', roles: ['APPRENANT'] };
  const autre = { ...apprenant, _id: new Types.ObjectId() };
  const formateur = { ...apprenant, _id: new Types.ObjectId(), roles: ['FORMATEUR'] };
  const personnes = [apprenant, autre, formateur];
  t.mock.method(Utilisateur, 'findById', id => ({ select: async () => personnes.find(p => String(p._id) === String(id)) }));
  t.mock.method(certificats, 'trouverFormationIdParChapitre', async () => null); 
  const contenuTexte = Buffer.from('Bienvenue dans ce chapitre.\nBon apprentissage !');
  const fichier = await fichiers.enregistrer(formateur._id, 'TEXTE', { originalname: 'cours.txt', size: contenuTexte.length, buffer: contenuTexte });
  const formation = new Formation({
    titre: 'Node.js', description: 'Cours', categories: ['Web'], prix: 10, image: fichier, statut: 'PUBLIEE', formateur,
    chapitres: [
      { titre: 'Suite', ordre: 2, ressources: [] },
      { titre: 'Introduction', ordre: 1, ressources: [
        { titre: 'Deuxième ressource', type: 'TEXTE', ordre: 2, contenu: fichier },
        { titre: 'Première ressource', type: 'TEXTE', ordre: 1, contenu: fichier },
      ] },
    ],
  }).toObject();
  const stock = new Inscription({
    apprenantId: apprenant._id, formationId: formation._id, statut: 'ACTIVE',
    paiements: [{ montant: 10, moyen: 'stripe', statut: 'CONFIRME', datePaiement: new Date() }], chapitresConsultes: [],
  }).toObject();
  let formationExiste = true;
  const trouver = filtre => {
    if (String(filtre.apprenantId) !== String(stock.apprenantId) || String(filtre.formationId) !== String(stock.formationId) || filtre.statut !== stock.statut) return null;
    if (!stock.paiements.some(p => p.statut === filtre.paiements.$elemMatch.statut)) return null;
    return stock;
  };
  t.mock.method(Inscription, 'findOne', filtre => ({ lean: async () => trouver(filtre) }));
  const lectureFormation = t.mock.method(Formation, 'findById', id => ({ lean: async () => formationExiste && String(id) === String(formation._id) ? formation : null }));
  t.mock.method(Quiz, 'findOne', () => ({ select: () => ({ lean: async () => ({ _id: new Types.ObjectId() }) }) }));
  const ecritures = t.mock.method(Inscription, 'updateOne', async (filtre, modification) => {
    if (!trouver(filtre)) return { matchedCount: 0 };
    const chapitreId = filtre['chapitresConsultes.chapitreId']?.$ne || filtre.chapitresConsultes?.$elemMatch.chapitreId;
    const progression = stock.chapitresConsultes.find(c => String(c.chapitreId) === String(chapitreId));
    if (modification.$push && !progression) stock.chapitresConsultes.push({ ...modification.$push.chapitresConsultes });
    if (modification.$set && progression && progression.dateTerminaison === null) {
      progression.dateTerminaison = modification.$set['chapitresConsultes.$[c].dateTerminaison'];
    }
    return { matchedCount: 1 };
  });
  t.mock.method(Inscription, 'findOneAndUpdate', (filtre, modification) => ({ lean: async () => {
    if (!trouver(filtre)) return null;
    const progression = stock.chapitresConsultes.find(c => String(c.chapitreId) === String(filtre['chapitresConsultes.chapitreId']));
    if (!progression) return null;
    const date = modification.$max['chapitresConsultes.$[c].dateDerniereConsultation'];
    if (date > progression.dateDerniereConsultation) progression.dateDerniereConsultation = date;
    return stock;
  } }));
  const serveur = app.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(async () => {
    serveur.closeAllConnections();
    await new Promise(resolve => serveur.close(resolve));
    await fs.rm(repertoire, { recursive: true, force: true });
    if (ancienSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = ancienSecret;
    if (ancienDossier === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = ancienDossier;
  });
  const base = `http://127.0.0.1:${serveur.address().port}`;
  const chapitre = formation.chapitres[1];
  const prefixe = `/api/contenu/${formation._id}/chapitres/${chapitre._id}`;
  async function requete(url = `${prefixe}/consultation`, { methode = 'POST', personne = apprenant, statut = 200, binaire = false } = {}) {
    const reponse = await fetch(base + url, { method: methode, headers: personne ? { Authorization: `Bearer ${signer(personne)}` } : {} });
    assert.equal(reponse.status, statut, `${url} : ${await reponse.clone().text()}`);
    return binaire ? reponse : reponse.json();
  }

  await t.test('sans session, mauvais rôle, autre apprenant et paiement non confirmé : refus sans écriture', async () => {
    await requete(undefined, { personne: null, statut: 401 });
    await requete(undefined, { personne: formateur, statut: 403 });
    await requete(undefined, { personne: autre, statut: 403 });
    stock.statut = 'EN_ATTENTE_PAIEMENT';
    await requete(undefined, { statut: 403 });
    stock.statut = 'ACTIVE';
    stock.paiements[0].statut = 'ECHOUE';
    await requete(undefined, { statut: 403 });
    stock.paiements[0].statut = 'CONFIRME';
    assert.equal(ecritures.mock.callCount(), 0);
    assert.equal(lectureFormation.mock.callCount(), 0);
  });
  await t.test('identifiants, formation et appartenance du chapitre contrôlés', async () => {
    await requete('/api/contenu/invalide/chapitres/invalide/consultation', { statut: 400 });
    formationExiste = false;
    await requete(undefined, { statut: 404 });
    formationExiste = true;
    await requete(`/api/contenu/${formation._id}/chapitres/${new Types.ObjectId()}/consultation`, { statut: 404 });
    formation.statut = 'BROUILLON';
    await requete(undefined, { statut: 403 });
    formation.statut = 'PUBLIEE';
    assert.equal(stock.chapitresConsultes.length, 0);
  });
  await t.test('consulter trie les ressources, enregistre la date serveur et ne révèle pas le stockage', async () => {
    const avant = Date.now();
    const resultat = await requete();
    assert.deepEqual(resultat.ressources.map(r => r.ordre), [1, 2]);
    assert.equal(resultat.ressources[0].contenu, undefined);
    assert.equal(resultat.ressources[0].url, undefined);
    assert.equal(resultat.ressources[0].nomFichier, 'cours.txt');
    assert.ok(new Date(resultat.progression.dateDerniereConsultation).getTime() >= avant);
    assert.equal(resultat.progression.dateTerminaison, null);
    assert.equal(resultat.suivant.titre, 'Suite');
    assert.equal(stock.chapitresConsultes.length, 1);
  });
  await t.test('le fichier est lisible avec les bons droits, protégé des autres comptes et chapitres', async () => {
    const url = `${prefixe}/ressources/${chapitre.ressources[0]._id}/fichier`;
    const reponse = await requete(url, { methode: 'GET', binaire: true });
    assert.equal(await reponse.text(), contenuTexte.toString());
    assert.match(reponse.headers.get('content-type'), /^text\/plain/);
    assert.equal(reponse.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(reponse.headers.get('cache-control'), 'private, no-store');
    await requete(url, { methode: 'GET', personne: autre, statut: 403 });
    await requete(`${prefixe}/ressources/${new Types.ObjectId()}/fichier`, { methode: 'GET', statut: 404 });
    const mauvaisChapitre = url.replace(String(chapitre._id), String(formation.chapitres[0]._id));
    await requete(mauvaisChapitre, { methode: 'GET', statut: 404 });
  });
  await t.test('terminer enregistre une première date et ne la remplace pas lors d’une relecture', async () => {
    const resultat = await requete(`${prefixe}/terminaison`);
    assert.ok(resultat.dateTerminaison);
    const ancienneDate = new Date('2025-01-01T10:00:00Z');
    stock.chapitresConsultes[0].dateTerminaison = ancienneDate;
    const seconde = await requete(`${prefixe}/terminaison`);
    assert.equal(seconde.dateTerminaison, ancienneDate.toISOString());
    await requete();
    assert.equal(stock.chapitresConsultes[0].dateTerminaison, ancienneDate);
  });
  await t.test('deux consultations simultanées ne dupliquent pas la progression ; dates monotones', async () => {
    stock.chapitresConsultes = [];
    await Promise.all([requete(), requete()]);
    assert.equal(stock.chapitresConsultes.length, 1);
    const dateFuture = new Date('2030-01-01T10:00:00Z');
    stock.chapitresConsultes[0].dateDerniereConsultation = dateFuture;
    await requete();
    assert.equal(stock.chapitresConsultes[0].dateDerniereConsultation, dateFuture);
    assert.ok(ecritures.mock.calls.some(c => c.arguments[0]['chapitresConsultes.chapitreId']?.$ne));
  });
  await t.test('une formation archivée reste accessible à son apprenant ayant payé', async () => {
    formation.statut = 'ARCHIVEE';
    assert.equal((await requete()).titre, chapitre.titre);
  });
});
