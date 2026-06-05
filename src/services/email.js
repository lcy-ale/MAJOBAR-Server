const { pool } = require('../config/db');
const nodemailer = require('nodemailer');

// ─── formatDate ────────────────────────────────────────────────────────────
// Converte una data dal formato ISO YYYY-MM-DD al formato italiano DD-MM-YYYY.
// La data nel DB è un oggetto Date o stringa YYYY-MM-DD; in entrambi i casi
// viene normalizzata prima della conversione.
function formatDate(date) {
  const str = date instanceof Date
    ? date.toISOString().split('T')[0]
    : String(date).split('T')[0];          // gestisce anche stringhe ISO complete
  const [y, m, d] = str.split('-');
  return `${d}-${m}-${y}`;
}

// ─── Crea il transporter SMTP usando esclusivamente le variabili .env ──────
// L'indirizzo mittente è quello dell'amministratore configurato nel .env.
// Non è richiesta nessuna tabella DB né interfaccia di configurazione.
function createTransporter() {
  const transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST    || 'smtp.gmail.com',
    port:   parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE  === 'true', // true = porta 465, false = STARTTLS
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  });

  // Campo "Da:" delle email inviate — nome visibile + indirizzo mittente
  const from = `"${process.env.EMAIL_FROM_NAME || 'Majobar'}" <${process.env.EMAIL_FROM_ADDRESS || process.env.SMTP_USER || ''}>`;

  return { transporter, from };
}

// ─── Template HTML base ───────────────────────────────────────────────────
// Tutte le email usano questo layout comune con header dorato e footer bar.
function buildEmailTemplate(title, content) {
  return `
<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0"
             style="background:#1e293b;border-radius:12px;overflow:hidden;border:1px solid #334155;">

        <!-- Header dorato con logo testuale -->
        <tr>
          <td style="background:linear-gradient(135deg,#92400e,#b45309);padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#fef3c7;font-size:28px;letter-spacing:3px;font-weight:300;">
              MAJOBAR
            </h1>
            <p style="margin:8px 0 0;color:#fde68a;font-size:13px;letter-spacing:1px;">
              ${title.toUpperCase()}
            </p>
          </td>
        </tr>

        <!-- Corpo del messaggio -->
        <tr>
          <td style="padding:40px;">
            ${content}
          </td>
        </tr>

        <!-- Footer con indirizzo bar -->
        <tr>
          <td style="background:#0f172a;padding:24px 40px;text-align:center;border-top:1px solid #334155;">
            <p style="margin:0;color:#64748b;font-size:12px;">
              Corso Europa, 14 · 24068 Seriate BG · 035 297612
            </p>
            <p style="margin:8px 0 0;color:#475569;font-size:11px;">
              Questa è una email automatica. Non rispondere a questo indirizzo.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Template conferma prenotazione ───────────────────────────────────────
function buildConfirmationEmail(res) {
  const contenuto = `
    <p style="color:#94a3b8;font-size:16px;margin:0 0 24px;">
      Gentile <strong style="color:#f1f5f9;">${res.user_name}</strong>,
    </p>
    <p style="color:#94a3b8;font-size:15px;margin:0 0 32px;">
      Siamo lieti di confermare la tua prenotazione al
      <strong style="color:#d97706;">Majobar</strong>. Ti aspettiamo!
    </p>

    <!-- Riepilogo dati prenotazione -->
    <table width="100%" cellpadding="0" cellspacing="0"
           style="background:#0f172a;border-radius:8px;border:1px solid #334155;margin-bottom:32px;">
      <tr>
        <td style="padding:20px 24px;border-bottom:1px solid #1e293b;">
          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Data</span><br/>
          <span style="color:#f1f5f9;font-size:16px;font-weight:600;">${formatDate(res.date)}</span>
        </td>
        <td style="padding:20px 24px;border-bottom:1px solid #1e293b;">
          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Ora</span><br/>
          <span style="color:#f1f5f9;font-size:16px;font-weight:600;">${res.time.toString().substring(0,5)}</span>
        </td>
        <td style="padding:20px 24px;border-bottom:1px solid #1e293b;">
          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Ospiti</span><br/>
          <span style="color:#f1f5f9;font-size:16px;font-weight:600;">${res.guests}</span>
        </td>
      </tr>
      ${res.notes ? `
      <tr>
        <td colspan="3" style="padding:16px 24px;">
          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Note</span><br/>
          <span style="color:#94a3b8;font-size:14px;">${res.notes}</span>
        </td>
      </tr>` : ''}
    </table>

    <p style="color:#64748b;font-size:13px;margin:0;">
      Per qualsiasi necessità contattaci al <strong style="color:#94a3b8;">035 297612</strong>.
    </p>`;

  return buildEmailTemplate('Prenotazione confermata', contenuto);
}

// ─── Template cancellazione prenotazione ──────────────────────────────────
function buildCancellationEmail(res) {
  const contenuto = `
    <p style="color:#94a3b8;font-size:16px;margin:0 0 24px;">
      Gentile <strong style="color:#f1f5f9;">${res.user_name}</strong>,
    </p>
    <p style="color:#94a3b8;font-size:15px;margin:0 0 32px;">
      Ci dispiace informarti che la tua prenotazione del
      <strong style="color:#f87171;">${formatDate(res.date)} alle ${res.time.toString().substring(0,5)}</strong>
      per <strong style="color:#f87171;">${res.guests} ospiti</strong>
      è stata <strong style="color:#f87171;">cancellata</strong>.
    </p>
    <p style="color:#64748b;font-size:13px;margin:0;">
      Per qualsiasi necessità o per effettuare una nuova prenotazione,
      contattaci al <strong style="color:#94a3b8;">035 297612</strong>.
    </p>`;

  return buildEmailTemplate('Prenotazione cancellata', contenuto);
}

// ─── Funzione principale: invia email al cliente su cambio stato ───────────
// Viene chiamata da reservations.js dopo ogni PATCH /status.
// Recupera l'email del cliente dal DB, sceglie il template in base allo stato
// e invia. Non lancia mai eccezioni: un errore SMTP non blocca la risposta HTTP.
async function sendReservationStatusEmail(reservation) {
  try {
    // Recupera l'email del cliente dalla tabella users
    const [userRows] = await pool.query(
      'SELECT email FROM users WHERE id = ?',
      [reservation.user_id]
    );

    if (userRows.length === 0) {
      console.warn(`⚠️  Email non inviata: utente ${reservation.user_id} non trovato.`);
      return;
    }

    const emailDestinatario = userRows[0].email;
    const { transporter, from } = createTransporter();

    let subject, html;

    if (reservation.status === 'CONFIRMED') {
      subject = '✅ Prenotazione confermata — Majobar';
      html    = buildConfirmationEmail(reservation);
    } else if (reservation.status === 'CANCELLED') {
      subject = '❌ Prenotazione cancellata — Majobar';
      html    = buildCancellationEmail(reservation);
    } else {
      return; // Nessuna email per stato PENDING o altri
    }

    await transporter.sendMail({ from, to: emailDestinatario, subject, html });
    console.log(`📧 Email "${subject}" inviata a ${emailDestinatario}`);

  } catch (err) {
    // Errore SMTP: logga ma non blocca il flusso HTTP
    console.error('⚠️  Errore invio email:', err.message);
  }
}

module.exports = { sendReservationStatusEmail };