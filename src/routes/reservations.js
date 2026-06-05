const express = require('express');
const { verifyToken, isAdmin } = require('../middleware/auth');
const {
  getAllReservations,
  getReservationById,
  createReservation,
  updateReservationStatus,
  deleteReservation,
} = require('../controllers/reservationController');

const router = express.Router();

// Lettura prenotazioni — utente vede le sue, admin vede tutte
router.get('/',    verifyToken, getAllReservations);
router.get('/:id', verifyToken, getReservationById);

// Creazione prenotazione — qualsiasi utente autenticato
router.post('/', verifyToken, createReservation);

// Aggiornamento stato — solo ADMIN
router.patch('/:id/status', verifyToken, isAdmin, updateReservationStatus);

// Eliminazione — utente elimina solo le proprie PENDING, admin elimina qualsiasi
router.delete('/:id', verifyToken, deleteReservation);

module.exports = router;
