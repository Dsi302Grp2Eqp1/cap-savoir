const { verifierProduction } = require('../src/utils/configuration');

try {
  // Ce script vérifie toujours le mode production, même lancé en développement.
  verifierProduction({ ...process.env, NODE_ENV: 'production' });
  console.log('Configuration de production valide.');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
