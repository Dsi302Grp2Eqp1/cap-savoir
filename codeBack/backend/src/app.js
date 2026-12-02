const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { etatBase } = require('./db');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(cors({
  origin: [
    'https://dsi302grp2eqp1.github.io',
    /^http:\/\/localhost:\d+$/,
    /^http:\/\/127\.0\.0\.1:\d+$/
  ],
  credentials: true
}));

app.post('/api/paiements/webhook', express.raw({ type: 'application/json' }),
  require('./controllers/paiements').webhook);
app.use(express.json());
app.use(require('./middlewares/certificats-auto')); // US30 : délivrance automatique

app.get('/health', (req, res) => res.sendStatus(200));

app.get('/health/db', async (req, res) => {
  try {
    const etat = await etatBase();
    res.status(etat.ok ? 200 : 503).json(etat);
  } catch (err) {
    console.error('health/db', err.message);
    res.status(503).json({ ok: false, erreur: 'base inaccessible' });
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/demandes-formateur', require('./routes/demandes-formateur'));
app.use('/backoffice', require('./routes/back-office'));
app.use('/api/formations', require('./routes/formations'));
app.use('/api/catalogue', require('./routes/catalogue')); // US16
app.use('/api/inscriptions', require('./routes/inscriptions')); // US17
app.use('/api/modifications', require('./routes/modifications')); // US13
app.use('/api/catalogue-formateur', require('./routes/catalogue-formateur')); // US15
app.use('/api/fichiers', require('./routes/fichiers'));
app.use('/api/paiements', require('./routes/paiements'));
app.use('/api/contenu', require('./routes/contenu'));
app.use('/api/certificats', require('./routes/certificats')); // US30, US31, US32
app.use('/verifier', require('./routes/verification')); // US32 page publique
app.use('/api', require('./routes/quiz'));

app.use((req, res) => res.status(404).json({ erreur: 'Route introuvable.' }));


app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  let statut = err.statut || 500;
  let message = err.message;
  if (err.type === 'entity.parse.failed' || err.name === 'ValidationError' || err.name === 'CastError') {
    statut = 400;
    message = 'Données invalides.';
  }
  if (err.type === 'entity.too.large') {
    statut = 413;
    message = 'Requête trop volumineuse.';
  }
  if (statut === 500) {
    console.error(err);
    message = 'Erreur interne du serveur.';
  }
  const reponse = { erreur: message };
  if (Array.isArray(err.manques)) reponse.manques = err.manques; // soumission : éléments manquants
  res.status(statut).json(reponse);
});
module.exports = app;
