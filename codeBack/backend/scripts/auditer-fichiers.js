const fs = require('node:fs/promises');
const path = require('node:path');

// Lecture seule : signale les restes d'un arrêt brutal et les anciennes paires
// fichier/JSON incomplètes. Ne supprime jamais de fichier, même temporaire.
async function auditer(repertoire) {
  const anomalies = [];
  let proprietaires;
  try {
    proprietaires = await fs.readdir(repertoire, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return anomalies;
    throw err;
  }
  for (const proprietaire of proprietaires) {
    if (!proprietaire.isDirectory() || !/^[a-f0-9]{24}$/i.test(proprietaire.name)) continue;
    const dossier = path.join(repertoire, proprietaire.name);
    const entrees = await fs.readdir(dossier, { withFileTypes: true });
    const noms = new Set(entrees.map(entree => entree.name));
    for (const entree of entrees) {
      const reference = path.join(proprietaire.name, entree.name);
      if (entree.isDirectory() && entree.name.startsWith('.upload-')) {
        anomalies.push({ reference, raison: 'Téléversement temporaire (en cours ou interrompu).' });
      } else if (entree.isDirectory() && entree.name.endsWith('.d')) {
        const fichiers = await fs.readdir(path.join(dossier, entree.name));
        if (!fichiers.includes('contenu') || !fichiers.includes('metadata.json')) {
          anomalies.push({ reference, raison: 'Dossier publié incomplet.' });
        }
      } else if (entree.isFile()) {
        const associe = entree.name.endsWith('.json') ? entree.name.slice(0, -5) : `${entree.name}.json`;
        if (!noms.has(associe)) anomalies.push({ reference, raison: 'Ancienne paire fichier/JSON incomplète.' });
      }
    }
  }
  return anomalies;
}

if (require.main === module) {
  require('dotenv').config();
  const repertoire = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../uploads'));
  auditer(repertoire).then(anomalies => {
    console.log(JSON.stringify({ anomalies }, null, 2));
    if (anomalies.length) process.exitCode = 1;
  }).catch(() => {
    console.error('Impossible de lire le stockage des fichiers. Vérifiez UPLOAD_DIR et ses permissions.');
    process.exitCode = 1;
  });
}

module.exports = { auditer };
