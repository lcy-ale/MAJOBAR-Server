const mysql = require('mysql2/promise');
require('dotenv').config();

// Pool di connessioni MySQL — riusa le connessioni esistenti invece di aprirne
// una nuova per ogni richiesta, migliorando le performance sotto carico
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '3306'),
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'majobar',
  waitForConnections: true,  // Le richieste attendono se il pool è esaurito
  connectionLimit:    10,    // Max connessioni contemporanee
  queueLimit:         0,     // 0 = coda illimitata
  timezone: '+00:00',        // UTC — tutte le date vengono gestite in UTC
});

// Verifica la connessione al DB all'avvio del server.
// Se fallisce, il processo termina: meglio fallire subito che rispondere con errori 500.
async function testConnection() {
  try {
    const conn = await pool.getConnection();
    console.log('Connesso a MySQL —', process.env.DB_NAME);
    conn.release(); // Restituisce la connessione al pool
  } catch (err) {
    console.error('Errore connessione MySQL:', err.message);
    process.exit(1);
  }
}

module.exports = { pool, testConnection };