// Vrai save() Mongoose ; seules les lectures et l'écriture du pilote sont
// simulées. Ce test vérifie la requête générée (__v / $inc) sans serveur MongoDB.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { Formation, Utilisateur } = require('../src/models');
const { Types } = require('mongoose');
const app = require('../src/app');
const { signer } = require('../src/utils/jeton');

test('réorganisations concurrentes : une réussite et un conflit HTTP 409', async t => {
  const ancienSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'cle-reservee-aux-tests-de-concurrence';
  const personne = { _id: new Types.ObjectId(), nom: 'Test', prenom: 'Formateur', roles: ['FORMATEUR'] };
  t.mock.method(Utilisateur, 'findById', () => ({ select: async () => ({ ...personne, roles: [...personne.roles] }) }));
  const serveur = app.listen(0, '127.0.0.1');
  await once(serveur, 'listening');
  t.after(async () => {
    serveur.closeAllConnections();
    await new Promise(resolve => serveur.close(resolve));
    if (ancienSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = ancienSecret;
  });
  const base = `http://127.0.0.1:${serveur.address().port}`;
  const jeton = signer(personne);
  const fichier = { nom: 'cours.txt', format: 'text/plain', taille: 10, url: '/api/fichiers/test' };

  for (const cible of ['chapitres', 'ressources']) {
    await t.test(cible, { timeout: 10000 }, async st => {
      let stock = new Formation({
        titre: 'Concurrence', description: 'Test', categories: ['Web'], prix: 0,
        image: fichier, statut: 'BROUILLON', formateur: personne, __v: 0,
        chapitres: [1, 2, 3].map(ordre => ({
          titre: `Chapitre ${ordre}`, ordre,
          ressources: [1, 2, 3].map(ordre => ({ titre: `Ressource ${ordre}`, ordre, type: 'TEXTE', contenu: fichier })),
        })),
      }).toObject();
      st.mock.method(Formation, 'findOne', async () => Formation.hydrate(stock));
      const ecritures = [];
      let debloquer;
      const deuxSauvegardes = new Promise(resolve => { debloquer = resolve; });
      st.mock.method(Formation.collection, 'updateOne', async (filtre, modification) => {
        ecritures.push({ filtre, modification });
        if (ecritures.length === 2) debloquer();
        await deuxSauvegardes;
        assert.equal(filtre.__v, 0, 'Mongoose filtre la version lue');
        assert.equal(modification.$inc.__v, 1, 'Mongoose incrémente aussi la version sur les tableaux');
        if (stock.__v !== filtre.__v) return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
        const gagnant = Formation.hydrate(stock);
        for (const [champ, valeur] of Object.entries(modification.$set)) gagnant.set(champ, valeur);
        gagnant.__v += modification.$inc.__v;
        stock = gagnant.toObject();
        return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
      });
      const chapitreId = String(stock.chapitres[0]._id);
      const ids = (cible === 'chapitres' ? stock.chapitres : stock.chapitres[0].ressources).map(e => String(e._id));
      const url = `/api/formations/${stock._id}/chapitres${cible === 'ressources' ? `/${chapitreId}/ressources` : ''}/ordre`;
      const ordres = [ids.toReversed(), [ids[1], ids[2], ids[0]]];
      const reponses = await Promise.all(ordres.map(ids => fetch(base + url, {
        method: 'PUT', headers: { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })));
      assert.deepEqual(reponses.map(r => r.status).sort(), [200, 409]);
      const succes = await reponses.find(r => r.status === 200).json();
      const conflit = await reponses.find(r => r.status === 409).json();
      assert.match(conflit.erreur, /Rechargez/);
      assert.equal(stock.__v, 1);
      assert.equal(ecritures.length, 2);
      const ordreStock = (cible === 'chapitres' ? stock.chapitres : stock.chapitres[0].ressources).map(e => String(e._id));
      const ordreReponse = (cible === 'chapitres' ? succes.chapitres : succes.chapitres[0].ressources).map(e => e._id);
      assert.deepEqual(ordreStock, ordreReponse, 'la requête en conflit ne remplace pas le premier ordre enregistré');
    });
  }
});
