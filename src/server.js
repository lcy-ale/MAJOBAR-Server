require('dotenv').config();

const express = require('express'); // Framework web per Node.js
const cors    = require('cors');    // Abilita Cross-Origin Resource Sharing
const { testConnection } = require('./config/db');

// Route modules
const authRouter         = require('./routes/auth');
const menuRouter         = require('./routes/menu');
const reservationsRouter = require('./routes/reservations');
const usersRouter        = require('./routes/users');

const app  = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware globali ────────────────────────────────────────────────────

app.use(cors({
  origin:      process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Health check ──────────────────────────────────────────────────────────
// Endpoint di controllo stato — utile per monitorare se il server è attivo
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Route ─────────────────────────────────────────────────────────────────
app.use('/api/auth',         authRouter);
app.use('/api/menu',         menuRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api/users',        usersRouter);

// ─── 404 handler ───────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route non trovata: ${req.method} ${req.path}` });
});

// ─── Error handler globale ─────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Errore non gestito:', err);
  res.status(500).json({ error: 'Errore interno del server.' });
});

// ─── Avvio ─────────────────────────────────────────────────────────────────
async function start() {
  await testConnection(); // Fallisce e termina se il DB non risponde
  app.listen(PORT, () => {
    console.log(`   MAJOBAR Server in ascolto su http://localhost:${PORT}`);
    console.log();
    console.log(`   Endpoint disponibili:`);
    console.log(`   POST   /api/auth/register`);
    console.log(`   POST   /api/auth/login`);
    console.log(`   GET    /api/auth/me`);
    console.log();
    console.log(`   GET    /api/menu`);
    console.log(`   GET    /api/menu/:id`);
    console.log(`   POST   /api/menu                      [ADMIN]`);
    console.log(`   PUT    /api/menu/:id                  [ADMIN]`);
    console.log(`   DELETE /api/menu/:id                  [ADMIN]`);
    console.log();
    console.log(`   GET    /api/reservations              [AUTH]`);
    console.log(`   POST   /api/reservations              [AUTH]`);
    console.log(`   PATCH  /api/reservations/:id/status   [ADMIN]`);
    console.log(`   DELETE /api/reservations/:id          [AUTH]`);
    console.log();
    console.log(`   GET    /api/users                     [ADMIN]`);
    console.log(`   GET    /api/users/:id                 [ADMIN]`);
    console.log(`   PATCH  /api/users/:id/role            [ADMIN]`);
    console.log(`   DELETE /api/users/:id                 [ADMIN]`);
    console.log();
    console.log(`   PATCH  /api/auth/password             [AUTH]`);
  });
}

start();
