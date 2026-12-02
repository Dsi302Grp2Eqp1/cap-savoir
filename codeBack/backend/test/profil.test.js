// US04 : consulter et modifier son profil, changer son mot de passe.
// Le repository utilisateurs est simulé en mémoire : aucune base, aucun serveur MongoDB.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');
const { Types } = require('mongoose');
const utilisateurs = require('../src/repositories/utilisateurs');
const jeton = require('../src/utils/jeton');
const app = require('../src/app');

test('US04 : profil et mot de passe', async (t) => {
  const sauvegarde = { ...process.env };
  process.env.JWT_SECRET = 'secret-de-test-uniquement';

  const sara = {
    _id: new Types.ObjectId(), nom: 'Ben Ali', prenom: 'Sara', email: 'sara@exemple.tn',
    roles: ['APPRENANT'], versionJeton: 0, motDePasse: await bcrypt.hash('Ancien123', 4),
  };
  const karim = { ...sara, _id: new Types.ObjectId(), prenom: 'Karim', email: 'karim@exemple.tn' };
  const comptes = [sara, karim];
  const trouver = (id) => comptes.find((u) => String(u._id) === String(id)) ?? null;

  t.mock.method(utilisateurs, 'trouverPourSession', async (id) => trouver(id));
  t.mock.method(utilisateurs, 'trouverParIdAvecMotDePasse', async (id) => trouver(id));
  t.mock.method(utilisateurs, 'modifierProfil', async (id, champs) => {
    if (comptes.some((u) => u.email === champs.email && String(u._id) !== String(id))) {
      throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    }
    return Object.assign(trouver(id), champs);
  });
  t.mock.method(utilisateurs, 'changerMotDePasse', async (id, hachage) => {
    const u = trouver(id);
    u.motDePasse = hachage;
    u.versionJeton += 1;
    return u;
  });

  const serveur = app.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  const base = `http://127.0.0.1:${serveur.address().port}`;

  async function api(methode, url, { jetonSession, body, statut = 200 } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (jetonSession) headers.Authorization = `Bearer ${jetonSession}`;
    const reponse = await fetch(base + url, { method: methode, headers, body: body && JSON.stringify(body) });
    const texte = await reponse.text();
    assert.equal(reponse.status, statut, `${methode} ${url} : ${texte}`);
    return texte ? JSON.parse(texte) : null;
  }

  try {
    await t.test('modifier son nom, son prénom et son email', async () => {
      const profil = await api('PATCH', '/api/auth/moi', {
        jetonSession: jeton.signer(sara),
        body: { nom: ' Ben Salah ', prenom: 'Sara', email: ' Sara.New@Exemple.tn ' },
      });
      assert.equal(profil.nom, 'Ben Salah');
      assert.equal(profil.email, 'sara.new@exemple.tn');
      assert.equal(profil.motDePasse, undefined, 'le hachage n\'est jamais renvoyé');
      assert.equal(profil.versionJeton, undefined);
    });

    await t.test('champs invalides, email déjà utilisé, sans connexion', async () => {
      const jetonSara = jeton.signer(sara);
      await api('PATCH', '/api/auth/moi', { jetonSession: jetonSara, body: { nom: '', prenom: 'Sara', email: 'sara@exemple.tn' }, statut: 400 });
      await api('PATCH', '/api/auth/moi', { jetonSession: jetonSara, body: { nom: 'A', prenom: 'Sara', email: 'pas-un-email' }, statut: 400 });
      const doublon = await api('PATCH', '/api/auth/moi', {
        jetonSession: jetonSara, body: { nom: 'A', prenom: 'Sara', email: 'karim@exemple.tn' }, statut: 409,
      });
      assert.equal(doublon.erreur, 'Cet email est déjà utilisé.');
      await api('PATCH', '/api/auth/moi', { body: { nom: 'A', prenom: 'B', email: 'a@b.tn' }, statut: 401 });
    });

    await t.test('mot de passe actuel incorrect ou nouveau trop faible', async () => {
      const jetonSara = jeton.signer(sara);
      const faux = await api('PUT', '/api/auth/moi/mot-de-passe', {
        jetonSession: jetonSara, body: { motDePasseActuel: 'Mauvais123', nouveauMotDePasse: 'Nouveau123' }, statut: 400,
      });
      assert.equal(faux.erreur, 'Mot de passe actuel incorrect.');
      await api('PUT', '/api/auth/moi/mot-de-passe', {
        jetonSession: jetonSara, body: { motDePasseActuel: 'Ancien123', nouveauMotDePasse: 'court' }, statut: 400,
      });
      assert.ok(await bcrypt.compare('Ancien123', sara.motDePasse), 'mot de passe inchangé');
    });

    await t.test('changer son mot de passe ferme les autres sessions', async () => {
      const ancienJeton = jeton.signer(sara);
      const session = await api('PUT', '/api/auth/moi/mot-de-passe', {
        jetonSession: ancienJeton, body: { motDePasseActuel: 'Ancien123', nouveauMotDePasse: 'Nouveau123' },
      });
      assert.ok(await bcrypt.compare('Nouveau123', sara.motDePasse), 'nouveau mot de passe haché');
      assert.equal(session.utilisateur.email, sara.email);
      await api('GET', '/api/auth/moi', { jetonSession: ancienJeton, statut: 401 });
      await api('GET', '/api/auth/moi', { jetonSession: session.jeton });
    });
  } finally {
    serveur.close();
    process.env = sauvegarde;
  }
});
