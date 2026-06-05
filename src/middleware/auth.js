const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

// ─── verifyToken ───────────────────────────────────────────────────────────
// Verifica il JWT e aggiunge req.user al request.
// 401 = token mancante o non valido/scaduto (standard HTTP corretto)
// Il ruolo nel token non è considerato affidabile per decisioni di sicurezza:
// viene letto sempre dal DB nei middleware successivi (isAdmin).
function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Estrae dopo "Bearer "

  if (!token) {
    return res.status(401).json({ error: 'Token mancante. Autenticazione richiesta.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, name, email, role }
    next();
  } catch (err) {
    // TokenExpiredError o JsonWebTokenError → 401, non 403
    const message = err.name === 'TokenExpiredError'
      ? 'Sessione scaduta. Effettua nuovamente il login.'
      : 'Token non valido. Autenticazione richiesta.';
    return res.status(401).json({ error: message });
  }
}

// ─── isAdmin ───────────────────────────────────────────────────────────────
// Verifica il ruolo DIRETTAMENTE nel DB, non dal JWT.
// Garantisce che la revoca dei permessi abbia effetto immediato.
async function isAdmin(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Utente non trovato.' });
    }

    if (rows[0].role !== 'ADMIN') {
      return res.status(403).json({ error: 'Accesso riservato agli amministratori.' });
    }

    req.user.role = rows[0].role;
    next();

  } catch (err) {
    console.error('Errore verifica ruolo admin:', err);
    res.status(500).json({ error: 'Errore interno del server.' });
  }
}

module.exports = { verifyToken, isAdmin };
