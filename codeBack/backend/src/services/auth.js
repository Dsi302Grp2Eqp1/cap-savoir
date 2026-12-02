const utilisateurs = require('../repositories/utilisateurs');
const ErreurApi = require('../utils/erreur-api');
const motDePasse = require('../utils/mot-de-passe');
const jeton = require('../utils/jeton');

const FORMAT_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MESSAGE_CONNEXION = 'Email ou mot de passe incorrect.';
const MESSAGE_MOT_DE_PASSE = `Mot de passe trop faible : au moins ${motDePasse.LONGUEUR_MIN} caractères, avec au moins une lettre et un chiffre.`;

function validerTexte(valeur, champ, longueurMax) {
  if (typeof valeur !== 'string' || !valeur.trim() || valeur.trim().length > longueurMax) {
    throw new ErreurApi(400, `${champ} invalide (obligatoire, maximum ${longueurMax} caractères).`);
  }
  return valeur.trim();
}

function normaliserEmail(email) {
  const valeur = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!FORMAT_EMAIL.test(valeur) || valeur.length > 254) {
    throw new ErreurApi(400, 'Email invalide.');
  }
  return valeur;
}

// Données renvoyées au client : jamais le hachage ni la version de session.
function profilPublic(utilisateur) {
  return {
    _id: utilisateur._id,
    nom: utilisateur.nom,
    prenom: utilisateur.prenom,
    email: utilisateur.email,
    roles: utilisateur.roles,
    dateCreation: utilisateur.dateCreation,
  };
}

// US01 : création d'un compte apprenant.
async function inscrire(donnees) {
  const nom = validerTexte(donnees.nom, 'Nom', 100);
  const prenom = validerTexte(donnees.prenom, 'Prénom', 100);
  const email = normaliserEmail(donnees.email);
  if (!motDePasse.estValide(donnees.motDePasse)) {
    throw new ErreurApi(400, MESSAGE_MOT_DE_PASSE);
  }

  try {
    const utilisateur = await utilisateurs.creer({
      nom,
      prenom,
      email,
      motDePasse: await motDePasse.hacher(donnees.motDePasse),
      roles: ['APPRENANT'], 
      dateCreation: new Date(),
    });
    return profilPublic(utilisateur);
  } catch (err) {
    throw emailDejaUtilise(err);
  }
}

function emailDejaUtilise(err) {
  return err?.code === 11000 ? new ErreurApi(409, 'Cet email est déjà utilisé.') : err;
}

// US02 : connexion.
async function connecter(donnees) {
  const email = typeof donnees.email === 'string' ? donnees.email.trim().toLowerCase() : '';
  const utilisateur = email ? await utilisateurs.trouverParEmailAvecMotDePasse(email) : null;

  const valide = await motDePasse.comparer(donnees.motDePasse, utilisateur?.motDePasse);
  if (!utilisateur || !valide) {
    throw new ErreurApi(401, MESSAGE_CONNEXION);
  }

  return { jeton: jeton.signer(utilisateur), utilisateur: profilPublic(utilisateur) };
}

// US02 : deconnection
async function deconnecter(utilisateur) {
  await utilisateurs.incrementerVersionJeton(utilisateur._id);
}

// US04 : modification profil
async function modifierProfil(utilisateur, donnees) {
  const champs = {
    nom: validerTexte(donnees.nom, 'Nom', 100),
    prenom: validerTexte(donnees.prenom, 'Prénom', 100),
    email: normaliserEmail(donnees.email),
  };
  try {
    return profilPublic(await utilisateurs.modifierProfil(utilisateur._id, champs));
  } catch (err) {
    throw emailDejaUtilise(err);
  }
}

// US04 : changement du mot de passe
async function changerMotDePasse(utilisateur, donnees) {
  const compte = await utilisateurs.trouverParIdAvecMotDePasse(utilisateur._id);
  if (!(await motDePasse.comparer(donnees.motDePasseActuel, compte?.motDePasse))) {
    throw new ErreurApi(400, 'Mot de passe actuel incorrect.');
  }
  if (!motDePasse.estValide(donnees.nouveauMotDePasse)) {
    throw new ErreurApi(400, MESSAGE_MOT_DE_PASSE);
  }
  const misAJour = await utilisateurs.changerMotDePasse(
    utilisateur._id,
    await motDePasse.hacher(donnees.nouveauMotDePasse),
  );
  return { jeton: jeton.signer(misAJour), utilisateur: profilPublic(misAJour) };
}

module.exports = {
  inscrire,
  connecter,
  deconnecter,
  modifierProfil,
  changerMotDePasse,
  profilPublic,
};
