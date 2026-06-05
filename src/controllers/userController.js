const { pool } = require('../config/db');

// ─── getAllUsers ────────────────────────────────────────────────────────────
// Restituisce tutti gli utenti senza password_hash. Richiede ruolo ADMIN.
async function getAllUsers(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, role FROM users ORDER BY id ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Errore getAllUsers:', err);
    res.status(500).json({ error: 'Errore nel recupero degli utenti.' });
  }
}

// ─── getUserById ───────────────────────────────────────────────────────────
// Restituisce un singolo utente per ID. Richiede ruolo ADMIN.
async function getUserById(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, role FROM users WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Utente non trovato.' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('Errore getUserById:', err);
    res.status(500).json({ error: "Errore nel recupero dell'utente." });
  }
}

// ─── updateUserRole ────────────────────────────────────────────────────────
// Promuove un utente ad ADMIN o lo riporta a USER. Richiede ruolo ADMIN.
// Protezioni: non si può modificare il proprio ruolo né revocare l'admin originale (id=1).
async function updateUserRole(req, res) {
  const { role } = req.body;

  if (!role || !['USER', 'ADMIN'].includes(role.toUpperCase())) {
    return res.status(400).json({ error: 'Ruolo non valido. Valori ammessi: USER, ADMIN' });
  }

  const targetId = parseInt(req.params.id);

  // Impedisce all'admin di modificare il proprio ruolo
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'Non puoi modificare il tuo stesso ruolo.' });
  }

  // Protegge l'amministratore originale (id=1) dalla revoca dei permessi
  if (targetId === 1 && role.toUpperCase() === 'USER') {
    return res.status(403).json({ error: "Non è possibile revocare i permessi all'amministratore principale." });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Utente non trovato.' });
    }

    await pool.query('UPDATE users SET role = ? WHERE id = ?', [role.toUpperCase(), req.params.id]);

    // Restituisce l'utente aggiornato
    const [updated] = await pool.query(
      'SELECT id, name, email, role FROM users WHERE id = ?',
      [req.params.id]
    );
    res.json(updated[0]);
  } catch (err) {
    console.error('Errore updateUserRole:', err);
    res.status(500).json({ error: "Errore nell'aggiornamento del ruolo." });
  }
}

// ─── deleteUser ────────────────────────────────────────────────────────────
// Elimina un utente. Le prenotazioni associate vengono rimosse automaticamente
// grazie al vincolo ON DELETE CASCADE nello schema SQL.
// Richiede ruolo ADMIN. Non si può eliminare se stessi né l'admin originale (id=1).
async function deleteUser(req, res) {
  const targetId = parseInt(req.params.id);

  // Impedisce all'admin di eliminare se stesso
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'Non puoi eliminare il tuo account tramite il pannello admin.' });
  }

  // Protegge l'amministratore originale (id=1) dall'eliminazione
  if (targetId === 1) {
    return res.status(403).json({ error: "Non è possibile eliminare l'amministratore principale." });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Utente non trovato.' });
    }

    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'Utente eliminato con successo.' });
  } catch (err) {
    console.error('Errore deleteUser:', err);
    res.status(500).json({ error: "Errore nell'eliminazione dell'utente." });
  }
}

module.exports = { getAllUsers, getUserById, updateUserRole, deleteUser };