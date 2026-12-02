// US19 : mapping entre HTTP, DTO et entités.
// Le contrôleur ne transmet jamais req.params / req.utilisateur bruts au service :
// il les transforme ici en objet simple, et le service renvoie un DTO.

function texte(valeur) {
  return typeof valeur === 'string' ? valeur.trim() : '';
}

function trier(tableau) {
  return [...(tableau || [])].sort((a, b) => a.ordre - b.ordre);
}

// ─── Requête HTTP → DTO d'entrée ─────────────────────────────────────────────

// L'apprenant vient du jeton, jamais du client.
function versDemandeContenu(req) {
  return {
    apprenantId: String(req.utilisateur._id),
    formationId: texte(req.params.formationId),
  };
}

// ─── Entité → DTO de sortie ──────────────────────────────────────────────────

// Les fichiers (champ contenu) ne sont jamais renvoyés : ils relèvent de US21.
function versRessourceDto(ressource) {
  return {
    _id: ressource._id,
    titre: ressource.titre,
    type: ressource.type,
    ordre: ressource.ordre,
  };
}

function versChapitreDto(chapitre) {
  return {
    _id: chapitre._id,
    titre: chapitre.titre,
    description: chapitre.description,
    ordre: chapitre.ordre,
    ressources: trier(chapitre.ressources).map(versRessourceDto),
  };
}

function versContenuDto(formation) {
  return {
    formationId: formation._id,
    titre: formation.titre,
    chapitres: trier(formation.chapitres).map(versChapitreDto),
  };
}

module.exports = { versDemandeContenu, versContenuDto };
