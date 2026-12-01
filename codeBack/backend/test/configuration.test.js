const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { verifierProduction } = require('../src/utils/configuration');

test('production : refuse les secrets absents, faibles ou par défaut sans les afficher', () => {
  for (const JWT_SECRET of [undefined, '', 'change-me', 'court', 'change-me'.repeat(8)]) {
    assert.throws(() => verifierProduction({ NODE_ENV: 'production', JWT_SECRET }), /JWT_SECRET/);
  }
  assert.doesNotThrow(() => verifierProduction({ NODE_ENV: 'test' }));
  const secretTest = 'valeur-aleatoire-reservee-aux-tests-123456789';
  assert.doesNotThrow(() => verifierProduction({ NODE_ENV: 'production', JWT_SECRET: secretTest }));
  const script = path.join(__dirname, '../scripts/verifier-production.js');
  for (const [JWT_SECRET, statut] of [['change-me', 1], [secretTest, 0]]) {
    const resultat = spawnSync(process.execPath, [script], {
      env: { ...process.env, JWT_SECRET }, encoding: 'utf8',
    });
    assert.equal(resultat.status, statut);
    assert.ok(!(resultat.stdout + resultat.stderr).includes(JWT_SECRET));
  }
});
