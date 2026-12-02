// US30 / US31 / US32 : mapping entre HTTP, DTO et entités.
// Le contrôleur ne transmet jamais req.body / req.params bruts au service :
// il les transforme ici en objets simples, et le service renvoie des DTO.

function texte(valeur) {
  return typeof valeur === 'string' ? valeur.trim() : '';
}

function normaliserIdentifiant(valeur) {
  return texte(valeur).toUpperCase().slice(0, 40);
}

// ─── Requête HTTP → DTO d'entrée ─────────────────────────────────────────────

// US30 : l'apprenant vient du jeton, jamais du client.
function versDemandeDelivrance(req) {
  return {
    apprenantId: String(req.utilisateur._id),
    formationId: texte(req.params.formationId),
  };
}

// US31
function versDemandeTelechargement(req) {
  return {
    apprenantId: String(req.utilisateur._id),
    identifiant: normaliserIdentifiant(req.params.identifiant),
  };
}

// US32 : valeur venant d'un paramètre d'URL ou du champ du formulaire.
function versDemandeVerification(valeur) {
  return { identifiant: normaliserIdentifiant(valeur) };
}

// « Mes certificats » : l'apprenant vient du jeton, rien n'est lu dans l'URL ni dans le body.
function versDemandeListe(req) {
  return { apprenantId: String(req.utilisateur._id) };
}

// US30 (automatique) : reconnaît « chapitre terminé » et « tentative de quiz » sans lire le body.
// Renvoie null pour toute autre requête.
const ROUTE_CHAPITRE = /\/chapitres\/([^/]+)\/terminaison\/?$/;
const ROUTE_QUIZ = /\/quiz\/([^/]+)\/tentatives\/?$/;

function versEvenementProgression(req) {
  if (req.method !== 'POST' || !req.utilisateur) return null;
  const chemin = String(req.originalUrl || '').split('?')[0];
  const apprenantId = String(req.utilisateur._id);

  const chapitre = ROUTE_CHAPITRE.exec(chemin);
  if (chapitre) return { apprenantId, type: 'chapitre', id: decodeURIComponent(chapitre[1]) };
  const quiz = ROUTE_QUIZ.exec(chemin);
  if (quiz) return { apprenantId, type: 'quiz', id: decodeURIComponent(quiz[1]) };
  return null;
}

// ─── Entité → DTO de sortie ──────────────────────────────────────────────────

function versCertificatDto(certificat) {
  return {
    identifiant: certificat.identifiantUnique,
    formationId: String(certificat.formationId),
    dateDelivrance: certificat.dateDelivrance,
    lienVerification: certificat.codeQR,
  };
}

// « Mes certificats » : le DTO de délivrance plus le titre de la formation.
// Un certificat dont la formation n'existe plus n'est pas listé : sa vérification
// publique et son PDF répondent aussi « introuvable ».
function versListeCertificatsDto(certificats, formations) {
  const titres = new Map(formations.map((f) => [String(f._id), f.titre]));
  return certificats
    .filter((c) => titres.has(String(c.formationId)))
    .map((c) => ({ ...versCertificatDto(c), titre: titres.get(String(c.formationId)) }));
}

function versVerificationDto(certificat, apprenant, formation) {
  return {
    valide: true,
    identifiant: certificat.identifiantUnique,
    apprenant: `${apprenant.prenom} ${apprenant.nom}`,
    formation: formation.titre,
    dateDelivrance: certificat.dateDelivrance,
  };
}

function versInvalideDto() {
  return { valide: false, message: 'Certificat invalide' };
}

function versDocumentPdfDto(certificat, apprenant, formation) {
  return {
    identifiant: certificat.identifiantUnique,
    apprenant: `${apprenant.prenom} ${apprenant.nom}`,
    formation: formation.titre,
    dateDelivrance: new Date(certificat.dateDelivrance).toLocaleDateString('fr-FR', {
      day: 'numeric', month: 'long', year: 'numeric',
    }),
    lienVerification: certificat.codeQR,
  };
}

module.exports = {
  versDemandeDelivrance,
  versDemandeTelechargement,
  versDemandeVerification,
  versDemandeListe,
  versEvenementProgression,
  versCertificatDto,
  versListeCertificatsDto,
  versVerificationDto,
  versInvalideDto,
  versDocumentPdfDto,
};
