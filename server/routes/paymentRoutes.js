const express = require('express');
const {
  gatewayStatus,
  payWithJazzCash,
  startSafepay,
  safepayReturn,
  safepayCancel,
  startBraintree,
  braintreeCheckoutPage,
  braintreePay,
} = require('../controllers/paymentController');
const { protect, customerOnly } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

// Opened by the phone's browser after Safepay checkout — no app token here;
// the HMAC signature check inside the controller is the protection.
router.all('/safepay/return', safepayReturn);
router.get('/safepay/cancel', safepayCancel);
// Braintree checkout page + charge: protected by the one-time checkout token, not the app login.
router.get('/braintree/checkout', braintreeCheckoutPage);
router.post('/braintree/pay', braintreePay);

// Everything below needs a logged-in user.
router.use(protect);
router.get('/status', gatewayStatus);
router.post('/jazzcash/:id', validateObjectId, customerOnly, payWithJazzCash);
router.post('/safepay/:id', validateObjectId, customerOnly, startSafepay);
router.post('/braintree/:id', validateObjectId, customerOnly, startBraintree);

module.exports = router;
