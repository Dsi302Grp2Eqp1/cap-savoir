const fs = require('node:fs/promises');
const path = require('node:path');
const ErreurApi = require('../utils/erreur-api');

function obtenirRepertoire() {
  const dossier = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads');
  return path.resolve(dossier);
}

function cheminInterne(dossier, ...parties) {
  const chemin = path.resolve(dossier, ...parties);
  const relatif = path.relative(dossier, chemin);
  if (relatif === '..' || relatif.startsWith(`..${path.sep}`) || path.isAbsolute(relatif)) {
    throw new ErreurApi(400, 'Référence de fichier invalide.');
  }
  return chemin;
}

function dossierUtilisateur(utilisateurId) {
  if (!/^[a-f0-9]{24}$/i.test(String(utilisateurId))) {
    throw new ErreurApi(400, 'Identifiant de propriétaire invalide.');
  }
  return cheminInterne(obtenirRepertoire(), String(utilisateurId));
}

async function enregistrer(utilisateurId, id, buffer, metadata) {
  const dossier = dossierUtilisateur(utilisateurId);
  await fs.mkdir(dossier, { recursive: true });
  const temporaire = await fs.mkdtemp(cheminInterne(dossier, '.upload-'));
  try {
    await fs.writeFile(path.join(temporaire, 'contenu'), buffer, { flag: 'wx' });
    await fs.writeFile(path.join(temporaire, 'metadata.json'), JSON.stringify(metadata), { flag: 'wx' });
    await fs.rename(temporaire, cheminInterne(dossier, `${id}.d`));
  } catch (err) {
    await fs.rm(temporaire, { recursive: true, force: true }).catch(() => {});
    throw err;
  }
  return metadata;
}

async function retrouver(utilisateurId, id) {
  const dossier = dossierUtilisateur(utilisateurId);
  let chemin = cheminInterne(dossier, `${id}.d`, 'contenu');
  let json;
  try {
    json = await fs.readFile(cheminInterne(dossier, `${id}.d`, 'metadata.json'), 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    chemin = cheminInterne(dossier, id);
    json = await fs.readFile(`${chemin}.json`, 'utf8');
  }
  const metadata = JSON.parse(json);
  await fs.access(chemin);
  return { chemin, metadata };
}

module.exports = { enregistrer, retrouver };
