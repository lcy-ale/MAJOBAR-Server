const express = require('express');
const { verifyToken, isAdmin } = require('../middleware/auth');
const { getAllItems, getItemById, createItem, updateItem, deleteItem } = require('../controllers/menuController');

const router = express.Router();

// Lettura menu — endpoint pubblici, nessuna autenticazione richiesta
router.get('/',    getAllItems);
router.get('/:id', getItemById);

// Gestione menu — solo ADMIN
router.post('/',    verifyToken, isAdmin, createItem);
router.put('/:id',  verifyToken, isAdmin, updateItem);
router.delete('/:id', verifyToken, isAdmin, deleteItem);

module.exports = router;
