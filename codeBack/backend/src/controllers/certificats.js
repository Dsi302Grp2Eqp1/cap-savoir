// US30 / US31 / US32 : le contrôleur transforme la requête en DTO, appelle le service, répond.
const service = require('../services/certificats');
const mapper = require('../dto/certificat');

// US30
async function delivrer(req, res) {
  const { certificat, cree } = await service.delivrer(mapper.versDemandeDelivrance(req));
  res.status(cree ? 201 : 200).json(certificat);
}

// Mes certificats : la liste de l'apprenant connecté
async function lister(req, res) {
  res.json(await service.lister(mapper.versDemandeListe(req)));
}

// US31
async function telecharger(req, res) {
  const { nomFichier, contenu } = await service.telecharger(mapper.versDemandeTelechargement(req));
  res.set('Content-Type', 'application/pdf');
  res.set('Content-Disposition', `attachment; filename="${nomFichier}"`);
  res.set('Cache-Control', 'private, no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  res.send(contenu);
}

// US32 : API publique (JSON)
async function verifier(req, res) {
  const resultat = await service.verifier(mapper.versDemandeVerification(req.params.identifiant));
  res.status(resultat.valide ? 200 : 404).json(resultat);
}

// US32 : page publique (EJS). Le formulaire envoie ?identifiant=... puis redirige.
async function pageFormulaire(req, res) {
  const { identifiant } = mapper.versDemandeVerification(req.query.identifiant);
  if (identifiant) return res.redirect(`/verifier/${encodeURIComponent(identifiant)}`);
  res.render('verification', { identifiant: '', resultat: null });
}

async function pageResultat(req, res) {
  const demande = mapper.versDemandeVerification(req.params.identifiant);
  const resultat = await service.verifier(demande);
  res.status(resultat.valide ? 200 : 404)
    .render('verification', { identifiant: demande.identifiant, resultat });
}

module.exports = { delivrer, lister, telecharger, verifier, pageFormulaire, pageResultat };
