const bcrypt  = require('bcrypt');
const jwt     = require('jsonwebtoken');
const { pool } = require('../config/db');

const SALT_ROUNDS = 10;

// ─── register ──────────────────────────────────────────────────────────────
// Crea un nuovo utente con ruolo USER, restituisce token JWT e dati utente.
async function register(req, res) {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Nome, email e password sono obbligatori.' });
  }

  if (password.length < 3) {
    return res.status(400).json({ error: 'La password deve essere di almeno 3 caratteri.' });
  }

  if (password.length > 128) {
    return res.status(400).json({ error: 'La password non può superare i 128 caratteri.' });
  }

  // Validazione formato email con regex base
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return res.status(400).json({ error: 'Formato email non valido.' });
  }

  // Lunghezza massima campi per prevenire input anomali
  if (name.trim().length > 100) {
    return res.status(400).json({ error: 'Il nome non può superare i 100 caratteri.' });
  }

  try {
    // Controlla se l'email è già registrata
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );

    if (existing.length > 0) {
      return res.status(409).json({ error: 'Email già registrata.' });
    }

    // Hash della password con bcrypt
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Inserimento del nuovo utente nel DB
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name.trim(), email.toLowerCase().trim(), passwordHash, 'USER']
    );

    const userId = result.insertId;

    // Generazione del token JWT firmato con il secret in .env
    const token = jwt.sign(
      { id: userId, name: name.trim(), email: email.toLowerCase().trim(), role: 'USER' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(201).json({
      token,
      user: { id: userId, name: name.trim(), email: email.toLowerCase().trim(), role: 'USER' }
    });

  } catch (err) {
    console.error('Errore register:', err);
    res.status(500).json({ error: 'Errore interno del server.' });
  }
}

// ─── login ─────────────────────────────────────────────────────────────────
// Verifica credenziali e restituisce token JWT se corrette.
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email e password sono obbligatorie.' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, password_hash, role FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenziali non valide.' });
    }

    const dbUser = rows[0];

    // Confronto sicuro tra password in chiaro e hash salvato
    const passwordMatch = await bcrypt.compare(password, dbUser.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Credenziali non valide.' });
    }

    // Generazione del token JWT
    const token = jwt.sign(
      { id: dbUser.id, name: dbUser.name, email: dbUser.email, role: dbUser.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      token,
      user: { id: dbUser.id, name: dbUser.name, email: dbUser.email, role: dbUser.role }
    });

  } catch (err) {
    console.error('Errore login:', err);
    res.status(500).json({ error: 'Errore interno del server.' });
  }
}

// ─── getMe ─────────────────────────────────────────────────────────────────
// Restituisce i dati dell'utente corrente — usato per validare il token al reload.
async function getMe(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, role FROM users WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Utente non trovato.' });
    }

    res.json({ user: rows[0] });

  } catch (err) {
    console.error('Errore getMe:', err);
    res.status(500).json({ error: 'Errore interno del server.' });
  }
}

// ─── changePassword ────────────────────────────────────────────────────────
// Permette a qualsiasi utente autenticato di cambiare la propria password.
// Richiede la password attuale per conferma di sicurezza.
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Password attuale e nuova password sono obbligatorie.' });
  }

  if (newPassword.length < 3) {
    return res.status(400).json({ error: 'La nuova password deve essere di almeno 3 caratteri.' });
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({ error: 'La nuova password deve essere diversa da quella attuale.' });
  }

  try {
    // Recupera l'hash corrente dal DB
    const [rows] = await pool.query(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Utente non trovato.' });
    }

    // Verifica che la password attuale fornita sia corretta
    const match = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Password attuale non corretta.' });
    }

    // Hash e salvataggio della nuova password
    const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await pool.query(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [newHash, req.user.id]
    );

    res.json({ message: 'Password aggiornata con successo.' });

  } catch (err) {
    console.error('Errore changePassword:', err);
    res.status(500).json({ error: 'Errore interno del server.' });
  }
}

module.exports = { register, login, getMe, changePassword };
