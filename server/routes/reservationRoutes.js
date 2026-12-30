const express = require('express');
const {
  getAvailability,
  createReservation,
  getMyReservations,
  getAllReservations,
  respondToReservation,
  cancelReservation,
} = require('../controllers/reservationController');
const { protect, managerOnly, customerOnly } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.get('/availability', getAvailability); // public: which slots are free
router.post('/', protect, customerOnly, createReservation);
router.get('/my', protect, getMyReservations);
router.get('/', protect, managerOnly, getAllReservations);
router.patch('/:id/cancel', validateObjectId, protect, cancelReservation);
router.patch('/:id', validateObjectId, protect, managerOnly, respondToReservation);

module.exports = router;
