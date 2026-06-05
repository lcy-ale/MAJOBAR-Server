const { pool } = require('../config/db');
const { sendReservationStatusEmail } = require('../services/email');

// Stati validi per una prenotazione
const VALID_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED'];

// ─── formatReservation ─────────────────────────────────────────────────────
// Converte una riga del DB nel formato atteso dal client React.
// Normalizza i tipi Date di MySQL in stringhe ISO e snake_case in camelCase.
// `user_email` è presente solo nelle righe restituite da getAllReservations
// (ADMIN), che usa una JOIN con users. Le altre query non lo includono,
// quindi il fallback '' evita undefined nel client.
function formatReservation(row) {
  return {
    id:        row.id,
    userId:    row.user_id,
    userName:  row.user_name,
    userEmail: row.user_email ?? '',
    date:      row.date instanceof Date
                 ? row.date.toISOString().split('T')[0]  // "YYYY-MM-DD"
                 : row.date,
    time:      typeof row.time === 'string'
                 ? row.time.substring(0, 5)              // "HH:MM" (senza secondi)
                 : row.time,
    guests:    row.guests,
    status:    row.status,
    notes:     row.notes || '',
    createdAt: row.created_at instanceof Date
                 ? row.created_at.toISOString()
                 : row.created_at,
  };
}

// ─── isValidOpeningTime ────────────────────────────────────────────────────
// Verifica che l'orario scelto rientri negli orari di apertura del locale.
// Lun–Gio: 06:00–23:00 | Ven–Dom: 06:00–00:00 e 00:00–02:00
function isValidOpeningTime(dateStr, timeStr) {
  const dayOfWeek = new Date(dateStr + 'T12:00:00').getDay(); // 0=Dom...6=Sab
  const [hours, minutes] = timeStr.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes;

  const openingTime      =  6 * 60; // 06:00
  const closingWeekday   = 23 * 60; // 23:00 (Lun–Gio)
  const closingWeekend   = 24 * 60; // 24:00 = mezzanotte, equivale a 00:00 del giorno stesso (Ven–Dom)
  const closingLateNight =  2 * 60; // 02:00 fascia notturna prolungata (Ven–Dom)

  // Lunedì–Giovedì: 06:00 – 23:00
  if (dayOfWeek >= 1 && dayOfWeek <= 4) {
    return totalMinutes >= openingTime && totalMinutes < closingWeekday;
  }

  // Venerdì–Domenica: 06:00 – 00:00  oppure  00:00 – 02:00
  // La seconda condizione non ha bisogno di >= 0: totalMinutes è sempre >= 0
  return (totalMinutes >= openingTime && totalMinutes < closingWeekend)
      || (totalMinutes < closingLateNight);
}

// ─── getAllReservations ────────────────────────────────────────────────────
// ADMIN → tutte le prenotazioni | USER → solo le proprie.
// ?own=true forza il filtro per user_id anche per l'admin (usato in Reservation.tsx).
async function getAllReservations(req, res) {
  try {
    // Legge il ruolo dal DB — non dal JWT — per gestire correttamente le revoche
    const [userRows] = await pool.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.id]
    );

    if (userRows.length === 0) {
      return res.status(401).json({ error: 'Utente non trovato.' });
    }

    const realRole = userRows[0].role;
    const ownOnly  = req.query.own === 'true';
    let query, params;

    if (realRole === 'ADMIN' && !ownOnly) {
      // L'admin vede tutto (AdminDashboard).
      // JOIN con users per includere user_email nella risposta.
      query  = `SELECT r.*, u.email AS user_email
                FROM reservations r
                JOIN users u ON u.id = r.user_id
                ORDER BY r.created_at DESC`;
      params = [];
    } else {
      // L'utente normale (o admin con ?own=true) vede solo le proprie.
      // email non necessaria: l'utente la conosce già.
      query  = 'SELECT * FROM reservations WHERE user_id = ? ORDER BY created_at DESC';
      params = [req.user.id];
    }

    const [rows] = await pool.query(query, params);
    res.json(rows.map(formatReservation));

  } catch (err) {
    console.error('Errore getAllReservations:', err);
    res.status(500).json({ error: 'Errore nel recupero delle prenotazioni.' });
  }
}

// ─── getReservationById ────────────────────────────────────────────────────
// Restituisce una prenotazione per ID. L'utente normale può vedere solo la propria.
async function getReservationById(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM reservations WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Prenotazione non trovata.' });
    }

    const reservation = rows[0];

    // Legge il ruolo dal DB — non dal JWT — per gestire correttamente le revoche
    const [roleRows] = await pool.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.id]
    );
    const realRole = roleRows.length > 0 ? roleRows[0].role : 'USER';

    // Blocca l'accesso se l'utente non è ADMIN e la prenotazione non è sua
    if (realRole !== 'ADMIN' && reservation.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Accesso non autorizzato.' });
    }

    res.json(formatReservation(reservation));

  } catch (err) {
    console.error('Errore getReservationById:', err);
    res.status(500).json({ error: 'Errore nel recupero della prenotazione.' });
  }
}

// ─── createReservation ────────────────────────────────────────────────────
// Crea una nuova prenotazione con stato PENDING.
// Lo userId e userName vengono presi dal JWT, non dal body (sicurezza).
async function createReservation(req, res) {
  const { date, time, guests, notes } = req.body;

  // Validazione campi obbligatori
  if (!date || !time || !guests) {
    return res.status(400).json({ error: 'Data, ora e numero ospiti sono obbligatori.' });
  }

  // Numero ospiti: 1–8 (oltre 8 serve contatto telefonico)
  const guestsNum = parseInt(guests);
  if (isNaN(guestsNum) || guestsNum < 1 || guestsNum > 8) {
    return res.status(400).json({ error: 'Il numero di ospiti deve essere tra 1 e 8.' });
  }

  // Lunghezza massima note
  if (notes && notes.length > 500) {
    return res.status(400).json({ error: 'Le note non possono superare i 500 caratteri.' });
  }

  // Verifica che la data non sia nel passato
  const reservationDate = new Date(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (reservationDate < today) {
    return res.status(400).json({ error: 'Non è possibile prenotare per una data passata.' });
  }

  // Verifica che data+ora non siano nel passato
  const selectedDatetime = new Date(`${date}T${time}:00`);
  if (selectedDatetime <= new Date()) {
    return res.status(400).json({ error: 'Non puoi prenotare per un orario già passato.' });
  }

  // Verifica orari di apertura del locale
  if (!isValidOpeningTime(date, time)) {
    return res.status(400).json({
      error: 'Orario fuori dai range di apertura. Lun–Gio: 06:00–23:00 | Ven–Dom: 06:00–02:00.'
    });
  }

  try {
    // Lo stato iniziale è sempre PENDING — sarà l'admin a confermare o rifiutare
    const [result] = await pool.query(
      `INSERT INTO reservations (user_id, user_name, date, time, guests, status, notes)
       VALUES (?, ?, ?, ?, ?, 'PENDING', ?)`,
      [req.user.id, req.user.name, date, time, guestsNum, notes?.trim() || null]
    );

    const [newRow] = await pool.query('SELECT * FROM reservations WHERE id = ?', [result.insertId]);
    res.status(201).json(formatReservation(newRow[0]));

  } catch (err) {
    console.error('Errore createReservation:', err);
    res.status(500).json({ error: 'Errore nella creazione della prenotazione.' });
  }
}

// ─── updateReservationStatus ───────────────────────────────────────────────
// Aggiorna lo stato di una prenotazione (CONFIRMED / CANCELLED).
// Richiede ruolo ADMIN. Invia email automatica all'utente.
async function updateReservationStatus(req, res) {
  const { status } = req.body;

  if (!status || !VALID_STATUSES.includes(status.toUpperCase())) {
    return res.status(400).json({ error: `Stato non valido. Valori ammessi: ${VALID_STATUSES.join(', ')}` });
  }

  try {
    const [existing] = await pool.query(
      'SELECT id FROM reservations WHERE id = ?',
      [req.params.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Prenotazione non trovata.' });
    }

    await pool.query(
      'UPDATE reservations SET status = ? WHERE id = ?',
      [status.toUpperCase(), req.params.id]
    );

    const [updated] = await pool.query('SELECT * FROM reservations WHERE id = ?', [req.params.id]);
    const updatedReservation = updated[0];

    // Invio email asincrono — non blocca la risposta HTTP in caso di errore SMTP
    sendReservationStatusEmail(updatedReservation);

    res.json(formatReservation(updatedReservation));

  } catch (err) {
    console.error('Errore updateReservationStatus:', err);
    res.status(500).json({ error: "Errore nell'aggiornamento dello stato." });
  }
}

// ─── deleteReservation ────────────────────────────────────────────────────
// ADMIN → elimina qualsiasi prenotazione.
// USER  → elimina solo le proprie se in stato PENDING.
async function deleteReservation(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM reservations WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Prenotazione non trovata.' });
    }

    const reservation = rows[0];

    // Legge il ruolo dal DB — non dal JWT — per gestire correttamente le revoche
    const [userRows] = await pool.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.id]
    );
    const realRole = userRows.length > 0 ? userRows[0].role : 'USER';

    if (realRole !== 'ADMIN') {
      // L'utente non può eliminare le prenotazioni di altri
      if (reservation.user_id !== req.user.id) {
        return res.status(403).json({ error: 'Accesso non autorizzato.' });
      }
      // L'utente può eliminare solo prenotazioni in attesa
      if (reservation.status !== 'PENDING') {
        return res.status(400).json({ error: 'Puoi cancellare solo prenotazioni in stato PENDING.' });
      }
    }

    await pool.query('DELETE FROM reservations WHERE id = ?', [req.params.id]);
    res.json({ message: 'Prenotazione eliminata con successo.' });

  } catch (err) {
    console.error('Errore deleteReservation:', err);
    res.status(500).json({ error: "Errore nell'eliminazione della prenotazione." });
  }
}

module.exports = {
  getAllReservations,
  getReservationById,
  createReservation,
  updateReservationStatus,
  deleteReservation,
};