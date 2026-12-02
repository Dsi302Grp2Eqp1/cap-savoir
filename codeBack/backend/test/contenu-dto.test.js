// US19 : le contrôleur ne passe jamais req brut au service (dto/contenu.js).
const { test } = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const mapper = require('../src/dto/contenu');

const id = () => new Types.ObjectId();

test('demande : l\'apprenant vient du jeton, la formation de l\'URL, rien d\'autre', () => {
  const utilisateur = { _id: id(), roles: ['APPRENANT'], motDePasse: 'secret' };
  const formationId = String(id());

  const demande = mapper.versDemandeContenu({
    utilisateur,
    params: { formationId: `  ${formationId} ` },
    body: { apprenantId: 'pirate' },
  });

  assert.deepStrictEqual(demande, { apprenantId: String(utilisateur._id), formationId });
});

test('demande : identifiant absent ou non texte : chaîne vide', () => {
  const utilisateur = { _id: id() };
  assert.strictEqual(mapper.versDemandeContenu({ utilisateur, params: {} }).formationId, '');
  assert.strictEqual(mapper.versDemandeContenu({ utilisateur, params: { formationId: { $ne: 1 } } }).formationId, '');
});

test('DTO de sortie : le champ contenu (fichier) n\'est jamais exposé', () => {
  const formation = {
    _id: id(), titre: 'F', prix: 99, formateur: id(),
    chapitres: [{ _id: id(), titre: 'A', ordre: 1, ressources: [{ _id: id(), titre: 'R', type: 'PDF', ordre: 1, contenu: { url: 'secret' } }] }],
  };
  const dto = mapper.versContenuDto(formation);
  assert.deepStrictEqual(Object.keys(dto).sort(), ['chapitres', 'formationId', 'titre']);
  assert.strictEqual(JSON.stringify(dto).includes('secret'), false);
});
