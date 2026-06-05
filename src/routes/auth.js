const express = require('express');
const { verifyToken } = require('../middleware/auth');
const { register, login, getMe, changePassword } = require('../controllers/authController');

const router = express.Router();

// Registrazione nuovo utente
router.post('/register', register);

// Login utente esistente
router.post('/login', login);

// Recupero dati utente corrente (richiede token valido)
router.get('/me', verifyToken, getMe);

// Cambio password (richiede token valido)
router.patch('/password', verifyToken, changePassword);

module.exports = router;
