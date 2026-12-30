const express = require('express');
const { createOrder, getMyOrders, getAllOrders, updateOrderStatus } = require('../controllers/orderController');
const { protect, managerOnly, customerOnly } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.use(protect); // every order route needs a logged-in user

router.post('/', customerOnly, createOrder);
router.get('/my', getMyOrders); // must be declared before any "/:id" route
router.get('/', managerOnly, getAllOrders);
router.patch('/:id/status', validateObjectId, managerOnly, updateOrderStatus);

module.exports = router;
