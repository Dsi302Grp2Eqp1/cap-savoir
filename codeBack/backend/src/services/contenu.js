// US19 : accès au contenu d'une formation après paiement confirmé.
// Le service ne parle jamais directement à MongoDB : tout passe par le repository.
const { isObjectIdOrHexString } = require('mongoose');
const repository = require('../repositories/contenu');
const mapper = require('../dto/contenu');
const ErreurApi = require('../utils/erreur-api');

function verifierIdentifiant(id) {
  if (!isObjectIdOrHexString(id)) throw new ErreurApi(400, 'Identifiant invalide.');
}

// L'accès dépend uniquement de l'inscription lue en base, jamais du navigateur.
async function lireContenu({ apprenantId, formationId }) {
  verifierIdentifiant(formationId);

  const inscription = await repository.trouverInscriptionActive(apprenantId, formationId);
  if (!inscription) throw new ErreurApi(403, 'Accès refusé : paiement non confirmé.');

  const formation = await repository.trouverFormation(formationId);
  if (!formation) throw new ErreurApi(404, 'Formation introuvable.');

  return mapper.versContenuDto(formation);
}

module.exports = { lireContenu };
