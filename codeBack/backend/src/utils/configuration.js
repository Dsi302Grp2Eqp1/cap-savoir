// Vérification partagée entre le démarrage de l'API et le déploiement CI.
function verifierProduction(env = process.env) {
  if (env.NODE_ENV !== 'production') return;
  const secret = env.JWT_SECRET?.trim() || '';
  if (secret.length < 32 || /change[-_ ]?me|your[-_ ]?secret|replace[-_ ]?me/i.test(secret)) {
    throw new Error('Production : JWT_SECRET doit être une valeur aléatoire privée de 32 caractères minimum, sans valeur par défaut.');
  }
}

module.exports = { verifierProduction };
