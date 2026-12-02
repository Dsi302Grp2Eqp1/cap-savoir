const router = require("express").Router();
const multer = require("multer");
const { authentifier, exigerRole } = require("../middlewares/authentification");
const ErreurApi = require("../utils/erreur-api");
const controller = require("../controllers/fichiers");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
}).single("fichier");

// Erreurs propres au téléversement des ressources et de la couverture.
function televerserFichier(req, res, next) {
  upload(req, res, (err) => {
    if (err?.code === "LIMIT_FILE_SIZE") return next(new ErreurApi(413, "Fichier trop volumineux (maximum 50 Mo)."));
    if (err?.name === "MulterError") return next(new ErreurApi(400, "Envoyer un seul fichier dans le champ fichier."));
    next(err);
  });
}
// US03 : réservé aux formateurs connectés ; req.utilisateur est le formateur courant.
router.use(authentifier, exigerRole("FORMATEUR"));
router.post("/", televerserFichier, controller.televerser);
router.get("/:utilisateurId/:fichierId", controller.telecharger);
module.exports = router;
