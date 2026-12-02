// Données de démonstration : comptes, formations, paiements, progression, certificat.
// Lancer :  node scripts/seed-demo.js   (relançable : supprime puis recrée les données [DEMO])
require('dotenv').config({ quiet: true });
const { Types } = require('mongoose');
const mongoose = require('mongoose');
const { connecter } = require('../src/db');
const { Utilisateur, Formation, Quiz, Inscription, Tentative, Certificat } = require('../src/models');
const motDePasse = require('../src/utils/mot-de-passe');

const MDP = 'Demo1234!';
const DOMAINE = '@demo.capsavoir.tn';
const PREFIXE = '[DEMO] ';
const IDENTIFIANT_CERTIFICAT = 'CS-A1B2C3D4E5';

const joursAvant = (n) => new Date(Date.now() - n * 24 * 3600 * 1000);
const image = { nom: 'cover.png', format: 'image/png', taille: 1024, url: 'https://placehold.co/600x400/png' };

async function nettoyer() {
  const utilisateurs = await Utilisateur.find({ email: new RegExp(`${DOMAINE.replace('.', '\\.')}$`) }).select('_id');
  const formations = await Formation.find({ titre: new RegExp(`^\\${PREFIXE}`) }).select('_id');
  const uids = utilisateurs.map((u) => u._id);
  const fids = formations.map((f) => f._id);
  await Promise.all([
    Certificat.deleteMany({ $or: [{ apprenantId: { $in: uids } }, { formationId: { $in: fids } }] }),
    Tentative.deleteMany({ apprenantId: { $in: uids } }),
    Inscription.deleteMany({ $or: [{ apprenantId: { $in: uids } }, { formationId: { $in: fids } }] }),
    Quiz.deleteMany({ formationId: { $in: fids } }),
    Formation.deleteMany({ _id: { $in: fids } }),
    Utilisateur.deleteMany({ _id: { $in: uids } }),
  ]);
}

async function creerCompte(prenom, nom, role) {
  return Utilisateur.create({
    prenom, nom,
    email: `${role.toLowerCase()}${DOMAINE}`,
    motDePasse: await motDePasse.hacher(MDP),
    roles: [role],
    dateCreation: new Date(),
    ...(role === 'FORMATEUR' ? { biographie: 'Formatrice de démonstration', domaineExpertise: 'Développement web' } : {}),
  });
}

async function creerFormation(formateur, titre, prix, nbChapitres) {
  const chapitres = Array.from({ length: nbChapitres }, (_, i) => ({
    _id: new Types.ObjectId(), titre: `Chapitre ${i + 1}`, description: `Contenu du chapitre ${i + 1}`, ordre: i + 1,
  }));
  const formation = await Formation.create({
    titre: PREFIXE + titre,
    description: 'Formation de démonstration pour tester les écrans.',
    categories: ['Démo'],
    prix, image, statut: 'PUBLIEE',
    formateur: { _id: formateur._id, nom: formateur.nom, prenom: formateur.prenom },
    chapitres,
  });
  const quiz = [];
  for (const ch of chapitres) {
    quiz.push(await Quiz.create({
      formationId: formation._id, chapitreId: ch._id, titre: `Quiz du ${ch.titre}`, scoreMinimum: 70,
      questions: [{
        enonce: 'Question de démonstration ?', points: 10,
        propositions: [{ texte: 'Bonne réponse', estCorrecte: true }, { texte: 'Mauvaise réponse', estCorrecte: false }],
      }],
    }));
  }
  formation.chapitres.forEach((ch, i) => { ch.quizId = quiz[i]._id; });
  await formation.save();
  return { formation, chapitres: formation.chapitres, quiz };
}

function paiement(statut, montant, ref) {
  return {
    _id: new Types.ObjectId(), montant, moyen: 'CARTE', referenceTransaction: ref, statut,
    datePaiement: statut === 'CONFIRME' ? joursAvant(10) : null,
  };
}

async function tentative(apprenantId, quizDoc, valide) {
  const q = quizDoc.questions[0];
  const bonne = q.propositions.find((p) => p.estCorrecte);
  const mauvaise = q.propositions.find((p) => !p.estCorrecte);
  const choix = valide ? bonne : mauvaise;
  await Tentative.create({
    apprenantId, quizId: quizDoc._id, numeroTentative: 1,
    dateDebut: joursAvant(5), dateFin: joursAvant(5),
    score: valide ? 100 : 0, valide,
    reponses: [{ questionId: q._id, propositionId: choix._id, estCorrecte: valide, pointsObtenus: valide ? q.points : 0 }],
  });
}

const consultes = (chapitres, nbTermines) => chapitres.map((ch, i) => ({
  chapitreId: ch._id,
  dateDerniereConsultation: joursAvant(6 - i),
  dateTerminaison: i < nbTermines ? joursAvant(6 - i) : null,
}));

(async () => {
  try {
    await connecter();
    await nettoyer();

    await creerCompte('Agent', 'Demo', 'AGENT');
    const formateur = await creerCompte('Formatrice', 'Demo', 'FORMATEUR');
    const apprenant = await creerCompte('Apprenant', 'Demo', 'APPRENANT');
    const A = apprenant._id;

    // 1. Tout terminé, certificat pas encore créé : la page le délivre (201)
    const f1 = await creerFormation(formateur, 'Certificat à obtenir', 49, 2);
    const p1 = paiement('CONFIRME', 49, 'cs_test_demo_confirme');
    await Inscription.create({ apprenantId: A, formationId: f1.formation._id, statut: 'ACTIVE', dateInscription: joursAvant(12),
      paiements: [p1], chapitresConsultes: consultes(f1.chapitres, 2) });
    for (const q of f1.quiz) await tentative(A, q, true);

    // 2. Certificat déjà délivré
    const f2 = await creerFormation(formateur, 'Certificat déjà délivré', 29, 2);
    await Inscription.create({ apprenantId: A, formationId: f2.formation._id, statut: 'ACTIVE', dateInscription: joursAvant(20),
      paiements: [paiement('CONFIRME', 29, 'cs_test_demo_confirme_2')], chapitresConsultes: consultes(f2.chapitres, 2) });
    for (const q of f2.quiz) await tentative(A, q, true);
    const base = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, '');
    await Certificat.create({ apprenantId: A, formationId: f2.formation._id, identifiantUnique: IDENTIFIANT_CERTIFICAT,
      dateDelivrance: joursAvant(2), codeQR: `${base}/verifier/${IDENTIFIANT_CERTIFICAT}` });

    // 3. En cours : liste « il vous reste à faire » (409)
    const f3 = await creerFormation(formateur, 'Formation en cours', 39, 3);
    await Inscription.create({ apprenantId: A, formationId: f3.formation._id, statut: 'ACTIVE', dateInscription: joursAvant(8),
      paiements: [paiement('CONFIRME', 39, 'cs_test_demo_confirme_3')], chapitresConsultes: consultes(f3.chapitres, 1) });
    await tentative(A, f3.quiz[0], false);

    // 4. Paiement en attente
    const f4 = await creerFormation(formateur, 'Paiement en attente', 59, 2);
    const p4 = paiement('EN_ATTENTE', 59, 'cs_test_demo_attente');
    await Inscription.create({ apprenantId: A, formationId: f4.formation._id, statut: 'EN_ATTENTE_PAIEMENT',
      dateInscription: joursAvant(1), paiements: [p4] });

    // 5. Paiement échoué
    const f5 = await creerFormation(formateur, 'Paiement échoué', 19, 2);
    const p5 = paiement('ECHOUE', 19, 'cs_test_demo_echoue');
    await Inscription.create({ apprenantId: A, formationId: f5.formation._id, statut: 'EN_ATTENTE_PAIEMENT',
      dateInscription: joursAvant(1), paiements: [p5] });

    // 6. Payante, non inscrite
    const f6 = await creerFormation(formateur, 'Non inscrit (payant)', 25, 2);

    const front = process.env.FRONT_URL || 'http://localhost:4200';
    console.log('\nDonnées de démonstration créées. Mot de passe de tous les comptes :', MDP);
    console.log(`  apprenant${DOMAINE}   (apprenant principal)`);
    console.log(`  formateur${DOMAINE}`);
    console.log(`  agent${DOMAINE}`);
    console.log('\nCertificats');
    console.log(`  à obtenir (201) : ${front}/apprenant/formation/${f1.formation._id}/certificat`);
    console.log(`  déjà délivré    : ${front}/apprenant/formation/${f2.formation._id}/certificat`);
    console.log(`  incomplet (409) : ${front}/apprenant/formation/${f3.formation._id}/certificat`);
    console.log(`  vérification    : ${front}/verifier/${IDENTIFIANT_CERTIFICAT}  et  ${base}/verifier/${IDENTIFIANT_CERTIFICAT}`);
    console.log('\nPaiements (page de résultat)');
    console.log(`  confirmé   : ${front}/paiement/resultat?ref=${p1._id}`);
    console.log(`  en attente : ${front}/paiement/resultat?ref=${p4._id}`);
    console.log(`  échoué     : ${front}/paiement/resultat?ref=${p5._id}`);
    console.log(`  page « Payer » : ${front}/apprenant/paiement/${f6.formation._id}`);
    process.exitCode = 0;
  } catch (err) {
    console.error('Seed impossible :', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
