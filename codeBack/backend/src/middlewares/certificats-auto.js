// US30 : délivrance automatique du certificat.
// Après une réponse réussie « chapitre terminé » ou « tentative de quiz », on tente de délivrer
// le certificat. Aucun fichier des autres modules (quiz, ressources apprenant) n'est modifié.
const mapper = require('../dto/certificat');
const service = require('../services/certificats');

function certificatAutomatique(req, res, next) {
  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;
    const evenement = mapper.versEvenementProgression(req);
    if (!evenement) return;
    service.delivrerApresProgression(evenement)
      .catch((err) => console.error('certificat automatique :', err.message));
  });
  next();
}

module.exports = certificatAutomatique;
