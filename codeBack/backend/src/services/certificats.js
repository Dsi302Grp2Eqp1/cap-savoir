// US30 : délivrance automatique du certificat (chapitres terminés + quiz validés).
// US31 : PDF téléchargeable par l'apprenant propriétaire.
// US32 : vérification publique par identifiant ou QR Code.
const crypto = require('node:crypto');
const { isObjectIdOrHexString } = require('mongoose');
const repository = require('../repositories/certificats');
const mapper = require('../dto/certificat');
const { genererPdf } = require('../utils/certificat-pdf');
const ErreurApi = require('../utils/erreur-api');

const FORMAT_IDENTIFIANT = /^CS-[0-9A-F]{10}$/;

function genererIdentifiant() {
  return `CS-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function urlVerification(identifiant) {
  const base = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, '');
  return `${base}/verifier/${identifiant}`;
}

// ─── US30 ────────────────────────────────────────────────────────────────────

// Liste lisible de ce qui manque pour obtenir le certificat.
async function chercherManques(inscription, formation) {
  const manques = [];
  const termines = new Set(
    (inscription.chapitresConsultes || [])
      .filter((c) => c.dateTerminaison)
      .map((c) => String(c.chapitreId)),
  );
  if (!formation.chapitres.length) manques.push('La formation ne contient aucun chapitre.');
  for (const chapitre of formation.chapitres) {
    if (!termines.has(String(chapitre._id))) manques.push(`Chapitre non terminé : ${chapitre.titre}`);
  }

  const quiz = await repository.trouverQuizFormation(formation._id);
  if (quiz.length) {
    const valides = new Set(
      (await repository.trouverQuizValides(inscription.apprenantId, quiz.map((q) => q._id)))
        .map((t) => String(t.quizId)),
    );
    for (const q of quiz) {
      if (!valides.has(String(q._id))) manques.push(`Quiz non validé : ${q.titre}`);
    }
  }
  return manques;
}

// Idempotent : un second appel renvoie le certificat déjà délivré.
async function delivrer({ apprenantId, formationId }) {
  if (!isObjectIdOrHexString(formationId)) throw new ErreurApi(400, 'Identifiant invalide.');

  const existant = await repository.trouverCertificat(apprenantId, formationId);
  if (existant) return { certificat: mapper.versCertificatDto(existant), cree: false };

  const inscription = await repository.trouverInscriptionActive(apprenantId, formationId);
  if (!inscription) throw new ErreurApi(403, 'Inscription active requise pour obtenir un certificat.');
  const formation = await repository.trouverFormation(formationId);
  if (!formation) throw new ErreurApi(404, 'Formation introuvable.');

  const manques = await chercherManques(inscription, formation);
  if (manques.length) {
    const erreur = new ErreurApi(409, 'Conditions non remplies : aucun certificat délivré.');
    erreur.manques = manques;
    throw erreur;
  }

  for (let essai = 0; essai < 3; essai++) {
    const identifiant = genererIdentifiant();
    try {
      const certificat = await repository.creerCertificat({
        apprenantId,
        formationId,
        identifiantUnique: identifiant,
        dateDelivrance: new Date(),
        codeQR: urlVerification(identifiant),
      });
      return { certificat: mapper.versCertificatDto(certificat), cree: true };
    } catch (err) {
      if (err.code !== 11000) throw err;
      // Doublon : soit deux requêtes simultanées (on renvoie le gagnant), soit identifiant déjà pris (on réessaie).
      const gagnant = await repository.trouverCertificat(apprenantId, formationId);
      if (gagnant) return { certificat: mapper.versCertificatDto(gagnant), cree: false };
    }
  }
  throw new ErreurApi(500, 'Impossible de générer un identifiant unique.');
}

// Délivrance automatique : appelée par le middleware après un chapitre terminé
// ou une tentative de quiz. Ne lève jamais d'erreur « normale » (conditions
// incomplètes, pas d'inscription active) : la réponse de l'apprenant n'est pas modifiée.
async function delivrerApresProgression({ apprenantId, type, id }) {
  if (!isObjectIdOrHexString(id)) return null;
  const formationId = type === 'chapitre'
    ? await repository.trouverFormationIdParChapitre(id)
    : await repository.trouverFormationIdParQuiz(id);
  if (!formationId) return null;

  try {
    return await delivrer({ apprenantId, formationId: String(formationId) });
  } catch (err) {
    if (err.statut === 403 || err.statut === 409) return null;
    throw err;
  }
}

// ─── Mes certificats ─────────────────────────────────────────────────────────

async function lister({ apprenantId }) {
  const certificats = await repository.listerParApprenant(apprenantId);
  if (!certificats.length) return [];
  const formations = await repository.trouverFormationsParIds(certificats.map((c) => c.formationId));
  return mapper.versListeCertificatsDto(certificats, formations);
}

// ─── US31 ────────────────────────────────────────────────────────────────────

async function telecharger({ apprenantId, identifiant }) {
  const certificat = FORMAT_IDENTIFIANT.test(identifiant)
    ? await repository.trouverParIdentifiant(identifiant)
    : null;
  if (!certificat) throw new ErreurApi(404, 'Certificat introuvable.');
  if (String(certificat.apprenantId) !== apprenantId) {
    throw new ErreurApi(403, 'Ce certificat ne vous appartient pas.');
  }

  const [apprenant, formation] = await Promise.all([
    repository.trouverApprenant(certificat.apprenantId),
    repository.trouverFormation(certificat.formationId),
  ]);
  if (!apprenant || !formation) throw new ErreurApi(404, 'Certificat introuvable.');

  const contenu = await genererPdf(mapper.versDocumentPdfDto(certificat, apprenant, formation));
  return { nomFichier: `certificat-${certificat.identifiantUnique}.pdf`, contenu };
}

// ─── US32 ────────────────────────────────────────────────────────────────────

async function verifier({ identifiant }) {
  if (!FORMAT_IDENTIFIANT.test(identifiant)) return mapper.versInvalideDto();
  const certificat = await repository.trouverParIdentifiant(identifiant);
  if (!certificat) return mapper.versInvalideDto();

  const [apprenant, formation] = await Promise.all([
    repository.trouverApprenant(certificat.apprenantId),
    repository.trouverFormation(certificat.formationId),
  ]);
  if (!apprenant || !formation) return mapper.versInvalideDto();
  return mapper.versVerificationDto(certificat, apprenant, formation);
}

module.exports = { delivrer, delivrerApresProgression, lister, telecharger, verifier };
