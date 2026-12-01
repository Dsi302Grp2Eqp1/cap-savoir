const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { Types } = require('mongoose');
const { Formation, Demande, Quiz, Utilisateur } = require('../src/models');
const app = require('../src/app');
const { signer } = require('../src/utils/jeton');

test('US11 : soumission complète, propriétaire, validation et verrouillage', async t => {
  const ancienSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'secret-tests-us11-sans-base-reelle';
  const formateur = { _id: new Types.ObjectId(), nom: 'Test', prenom: 'Formateur', roles: ['FORMATEUR'] };
  const autre = { ...formateur, _id: new Types.ObjectId() };
  const apprenant = { ...formateur, _id: new Types.ObjectId(), roles: ['APPRENANT'] };
  const comptes = [formateur, autre, apprenant];
  t.mock.method(Utilisateur, 'findById', id => ({ select: async () => comptes.find(c => String(c._id) === String(id)) }));
  const formationInitiale = () => new Formation({
    titre: 'Node.js', description: 'Apprendre Express', categories: ['Web'], prix: 10,
    image: { nom: 'image.png', format: 'image/png', taille: 50, url: '/api/fichiers/image.png' },
    formateur, statut: 'BROUILLON', chapitres: [{ titre: 'Introduction', ordre: 1 }, { titre: 'Suite', ordre: 2 }], __v: 0,
  }).toObject();
  let stock = formationInitiale();
  let quiz = [];
  const demandes = [];
  let erreurCreation = false;
  t.mock.method(Formation, 'findOne', async filtre =>
    String(filtre._id) === String(stock._id) && String(filtre['formateur._id']) === String(stock.formateur._id)
      ? Formation.hydrate(stock) : null);
  t.mock.method(Quiz, 'find', async filtre => quiz.filter(q => String(q.formationId) === String(filtre.formationId)));
  const changer = (filtre, maj) => {
    if (String(filtre._id) !== String(stock._id) || filtre.statut !== stock.statut || filtre.__v !== stock.__v) return null;
    if (filtre['formateur._id'] && String(filtre['formateur._id']) !== String(stock.formateur._id)) return null;
    Object.assign(stock, maj.$set);
    stock.__v += maj.$inc.__v;
    return Formation.hydrate(stock);
  };
  t.mock.method(Formation, 'findOneAndUpdate', async (...args) => changer(...args));
  t.mock.method(Formation, 'updateOne', async (...args) => ({ matchedCount: changer(...args) ? 1 : 0 }));
  t.mock.method(Demande, 'create', async donnees => {
    if (erreurCreation) throw new Error('échec création de demande simulé');
    const demande = new Demande(donnees);
    await demande.validate();
    demandes.push(demande);
    return demande;
  });
  const completerQuiz = () => {
    quiz = stock.chapitres.map(c => new Quiz({
      formationId: stock._id, chapitreId: c._id, titre: 'Évaluation', scoreMinimum: 50,
      questions: [{ enonce: 'Question', points: 1, propositions: [{ texte: 'Oui', estCorrecte: true }, { texte: 'Non', estCorrecte: false }] }],
    }));
  };
  const serveur = app.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(async () => {
    serveur.closeAllConnections();
    await new Promise(resolve => serveur.close(resolve));
    if (ancienSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = ancienSecret;
  });
  const base = `http://127.0.0.1:${serveur.address().port}`;
  async function requete({ personne = formateur, url = `/api/formations/${stock._id}/soumission`, methode = 'POST', statut = 201 } = {}) {
    const reponse = await fetch(base + url, { method: methode, headers: personne ? { Authorization: `Bearer ${signer(personne)}` } : {} });
    const corps = await reponse.json();
    assert.equal(reponse.status, statut, JSON.stringify(corps));
    return corps;
  }

  await t.test('authentification, rôle, propriétaire et identifiant contrôlés', async () => {
    await requete({ personne: null, statut: 401 });
    await requete({ personne: apprenant, statut: 403 });
    await requete({ personne: autre, statut: 404 });
    await requete({ url: '/api/formations/invalide/soumission', statut: 400 });
    assert.equal(demandes.length, 0);
  });
  await t.test('liste tous les chapitres sans quiz, sans changer le brouillon', async () => {
    const resultat = await requete({ statut: 400 });
    assert.equal(resultat.manques.length, 2);
    assert.match(resultat.manques.join(' '), /Introduction/);
    assert.match(resultat.manques.join(' '), /Suite/);
    assert.equal(stock.statut, 'BROUILLON');
    assert.equal(demandes.length, 0);
    stock.chapitres = [];
    assert.match((await requete({ statut: 400 })).manques.join(' '), /au moins un chapitre/);
    stock = formationInitiale();
  });
  await t.test('quiz incomplet refusé ; quiz lié par chapitreId accepté sans quizId', async () => {
    completerQuiz();
    quiz[0].questions = [];
    assert.match((await requete({ statut: 400 })).manques.join(' '), /complétez le quiz/);
    completerQuiz();
    const resultat = await requete();
    assert.equal(resultat.formation.statut, 'SOUMISE');
    assert.equal(resultat.demande.typeValidation, 'NOUVELLE_FORMATION');
    assert.equal(resultat.demande.statut, 'EN_ATTENTE');
    assert.equal(resultat.demande.formationId, String(stock._id));
    assert.ok(resultat.demande.dateSoumission);
    assert.equal(demandes.length, 1);
    await requete({ statut: 409 });
  });
  await t.test('une formation soumise refuse les changements de chapitres, ressources et quiz', async () => {
    const chapitre = stock.chapitres[0];
    await requete({ url: `/api/formations/${stock._id}/chapitres/${chapitre._id}`, methode: 'PATCH', statut: 409 });
    await requete({ url: `/api/formations/${stock._id}/chapitres/${chapitre._id}/ressources`, statut: 409 });
    await requete({ url: `/api/formations/${stock._id}/chapitres/${chapitre._id}/quiz`, methode: 'PUT', statut: 409 });
  });
  await t.test('échec de demande : retour conditionnel au brouillon', async st => {
    stock = formationInitiale();
    completerQuiz();
    erreurCreation = true;
    st.mock.method(console, 'error', () => {});
    await requete({ statut: 500 });
    assert.equal(stock.statut, 'BROUILLON');
    assert.equal(stock.__v, 2);
    erreurCreation = false;
  });
  await t.test('deux soumissions simultanées : une seule demande', async () => {
    stock = formationInitiale();
    completerQuiz();
    const avant = demandes.length;
    const url = base + `/api/formations/${stock._id}/soumission`;
    const reponses = await Promise.all([1, 2].map(() => fetch(url, {
      method: 'POST', headers: { Authorization: `Bearer ${signer(formateur)}` },
    })));
    assert.deepEqual(reponses.map(r => r.status).sort(), [201, 409]);
    assert.equal(demandes.length, avant + 1);
  });
});
