const express = require('express');
const { verifyToken, isAdmin } = require('../middleware/auth');
const { getAllUsers, getUserById, updateUserRole, deleteUser } = require('../controllers/userController');

const router = express.Router();

// Tutte le operazioni sugli utenti sono riservate agli ADMIN
router.get('/',            verifyToken, isAdmin, getAllUsers);
router.get('/:id',         verifyToken, isAdmin, getUserById);
router.patch('/:id/role',  verifyToken, isAdmin, updateUserRole);
router.delete('/:id',      verifyToken, isAdmin, deleteUser);

module.exports = router;
