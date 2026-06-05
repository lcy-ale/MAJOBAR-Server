const { pool } = require('../config/db');

// Categorie valide del menu — usate per la validazione degli input
const VALID_CATEGORIES = ['COCKTAILS', 'WINE', 'BEER', 'FOOD'];

// ─── getAllItems ────────────────────────────────────────────────────────────
// Restituisce tutti gli elementi del menu, con filtro opzionale per categoria.
// Endpoint pubblico — non richiede autenticazione.
async function getAllItems(req, res) {
  try {
    const { category } = req.query;

    let query = 'SELECT * FROM menu_items';
    const params = [];

    // Applica filtro categoria se presente e valida
    if (category && VALID_CATEGORIES.includes(category.toUpperCase())) {
      query += ' WHERE category = ?';
      params.push(category.toUpperCase());
    }

    query += ' ORDER BY category, name';

    const [rows] = await pool.query(query, params);
    res.json(rows);

  } catch (err) {
    console.error('Errore getAllItems:', err);
    res.status(500).json({ error: 'Errore nel recupero del menu.' });
  }
}

// ─── getItemById ───────────────────────────────────────────────────────────
// Restituisce un singolo elemento del menu per ID.
async function getItemById(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM menu_items WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Elemento non trovato.' });
    }

    res.json(rows[0]);

  } catch (err) {
    console.error('Errore getItemById:', err);
    res.status(500).json({ error: "Errore nel recupero dell'elemento." });
  }
}

// ─── createItem ────────────────────────────────────────────────────────────
// Crea un nuovo elemento del menu. Richiede ruolo ADMIN.
async function createItem(req, res) {
  const { name, description, price, category, image } = req.body;

  // Validazione campi obbligatori
  if (!name || !price || !category) {
    return res.status(400).json({ error: 'Nome, prezzo e categoria sono obbligatori.' });
  }

  if (!VALID_CATEGORIES.includes(category.toUpperCase())) {
    return res.status(400).json({ error: `Categoria non valida. Valori ammessi: ${VALID_CATEGORIES.join(', ')}` });
  }

  if (isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
    return res.status(400).json({ error: 'Il prezzo deve essere un numero positivo.' });
  }

  if (parseFloat(price) > 9999) {
    return res.status(400).json({ error: 'Il prezzo non può superare €9999.' });
  }

  if (name.trim().length > 100) {
    return res.status(400).json({ error: 'Il nome non può superare i 100 caratteri.' });
  }

  if (description && description.length > 300) {
    return res.status(400).json({ error: 'La descrizione non può superare i 300 caratteri.' });
  }

  try {
    const [result] = await pool.query(
      'INSERT INTO menu_items (name, description, price, category, image) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), description?.trim() || null, parseFloat(price), category.toUpperCase(), image?.trim() || null]
    );

    // Restituisce l'elemento appena creato con l'ID assegnato dal DB
    const [newItem] = await pool.query('SELECT * FROM menu_items WHERE id = ?', [result.insertId]);
    res.status(201).json(newItem[0]);

  } catch (err) {
    console.error('Errore createItem:', err);
    res.status(500).json({ error: "Errore nella creazione dell'elemento." });
  }
}

// ─── updateItem ────────────────────────────────────────────────────────────
// Aggiorna un elemento esistente del menu (aggiornamento parziale).
// Richiede ruolo ADMIN.
async function updateItem(req, res) {
  const { name, description, price, category, image } = req.body;

  if (category && !VALID_CATEGORIES.includes(category.toUpperCase())) {
    return res.status(400).json({ error: `Categoria non valida. Valori ammessi: ${VALID_CATEGORIES.join(', ')}` });
  }

  if (price && (isNaN(parseFloat(price)) || parseFloat(price) <= 0)) {
    return res.status(400).json({ error: 'Il prezzo deve essere un numero positivo.' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM menu_items WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Elemento non trovato.' });
    }

    // Costruisce la SET clause dinamicamente — aggiorna solo i campi presenti nel body.
    // Per image e description (campi opzionali) usa 'in req.body' per distinguere
    // "campo non inviato" (nessun aggiornamento) da "inviato vuoto" (azzera il campo).
    const fields = [];
    const values = [];

    if (name !== undefined && name.trim()) {
      fields.push('name = ?');
      values.push(name.trim());
    }
    if ('description' in req.body) {
      fields.push('description = ?');
      values.push(description?.trim() || null);
    }
    if (price !== undefined) {
      fields.push('price = ?');
      values.push(parseFloat(price));
    }
    if (category !== undefined) {
      fields.push('category = ?');
      values.push(category.toUpperCase());
    }
    if ('image' in req.body) {
      fields.push('image = ?');
      values.push(image?.trim() || null);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'Nessun campo da aggiornare.' });
    }

    values.push(req.params.id);
    await pool.query(
      `UPDATE menu_items SET ${fields.join(', ')} WHERE id = ?`,
      values
    );

    const [updated] = await pool.query('SELECT * FROM menu_items WHERE id = ?', [req.params.id]);
    res.json(updated[0]);

  } catch (err) {
    console.error('Errore updateItem:', err);
    res.status(500).json({ error: "Errore nell'aggiornamento dell'elemento." });
  }
}

// ─── deleteItem ────────────────────────────────────────────────────────────
// Elimina un elemento del menu per ID. Richiede ruolo ADMIN.
async function deleteItem(req, res) {
  try {
    const [existing] = await pool.query('SELECT id FROM menu_items WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Elemento non trovato.' });
    }

    await pool.query('DELETE FROM menu_items WHERE id = ?', [req.params.id]);
    res.json({ message: 'Elemento eliminato con successo.' });

  } catch (err) {
    console.error('Errore deleteItem:', err);
    res.status(500).json({ error: "Errore nell'eliminazione dell'elemento." });
  }
}

module.exports = { getAllItems, getItemById, createItem, updateItem, deleteItem };
