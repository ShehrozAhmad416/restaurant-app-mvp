const Order = require('../models/Order');
const handleError = require('../utils/handleError');
const jazzcash = require('../services/jazzcash');
const safepay = require('../services/safepay');
const braintree = require('../services/braintree');
const crypto = require('crypto');

const MOBILE_REGEX = /^03\d{9}$/; // 03XXXXXXXXX (11 digits, no dash)
const CNIC6_REGEX = /^\d{6}$/;

// Which gateway is switched on: PAYMENT_GATEWAY=braintree | safepay | jazzcash in server/.env
const GATEWAYS = ['jazzcash', 'safepay', 'braintree'];
const activeGateway = () => {
  const g = (process.env.PAYMENT_GATEWAY || 'jazzcash').toLowerCase();
  return GATEWAYS.includes(g) ? g : 'jazzcash';
};
const GATEWAY_NAME = { jazzcash: 'JazzCash', safepay: 'Safepay', braintree: 'Braintree' };

// Shared checks: order exists, belongs to this customer, can still be paid.
async function loadPayableOrder(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' }) && null;
  // SECURITY: a customer can only pay for their own order
  if (String(order.user) !== String(req.user._id)) return res.status(403).json({ message: 'This is not your order' }) && null;
  if (order.paymentStatus === 'Paid') return res.status(409).json({ message: 'This order is already paid' }) && null;
  if (order.status === 'Cancelled') return res.status(400).json({ message: 'A cancelled order cannot be paid' }) && null;
  return order;
}

// GET /api/payments/status — tells the app which gateway to show
function gatewayStatus(req, res) {
  const gateway = activeGateway();
  const services = { jazzcash, safepay, braintree };
  const ready = services[gateway].getConfig().ready;
  return res.status(200).json({ gateway, ready, mode: 'sandbox' });
}

// ---------------- JazzCash (Mobile Wallet) ----------------
// POST /api/payments/jazzcash/:id   Body: { mobileNumber, cnicLast6 }
async function payWithJazzCash(req, res) {
  try {
    if (activeGateway() !== 'jazzcash') return res.status(400).json({ message: `JazzCash is switched off. The active gateway is ${GATEWAY_NAME[activeGateway()]}.` });
    const mobileNumber = String(req.body?.mobileNumber || '').replace(/[^\d]/g, '');
    const cnicLast6 = String(req.body?.cnicLast6 || '').trim();
    if (!MOBILE_REGEX.test(mobileNumber)) {
      return res.status(400).json({ message: 'Enter the JazzCash number as 03XXXXXXXXX (11 digits)' });
    }
    if (!CNIC6_REGEX.test(cnicLast6)) return res.status(400).json({ message: 'Enter the last 6 digits of the CNIC' });

    const order = await loadPayableOrder(req, res);
    if (!order) return undefined;

    // SECURITY: the amount is the total saved on the server, never a number sent by the app.
    const result = await jazzcash.chargeWallet({
      amountRupees: order.total,
      mobileNumber,
      cnicLast6,
      billReference: `ORD${String(order._id).slice(-8).toUpperCase()}`,
      description: `Restaurant order ${String(order._id).slice(-6).toUpperCase()}`,
    });

    order.paymentMethod = 'JazzCash';
    order.paymentStatus = result.ok ? 'Paid' : 'Failed';
    order.payment = {
      txnRefNo: result.txnRefNo,
      responseCode: result.code,
      responseMessage: result.message,
      paidAt: result.ok ? new Date() : null,
    };
    await order.save();

    return res.status(result.ok ? 200 : 402).json({
      message: result.ok ? 'Payment successful' : `Payment failed: ${result.message}`,
      code: result.code,
      txnRefNo: result.txnRefNo,
      order,
    });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    return handleError(res, error);
  }
}

// ---------------- Safepay (hosted checkout) ----------------
// The phone's browser must be able to open these URLs, so we build them from the
// address the app used to reach us (e.g. http://192.168.100.38:5000).
const serverBase = (req) => process.env.SERVER_PUBLIC_URL || `${req.protocol}://${req.get('host')}`;

// POST /api/payments/safepay/:id  → { checkoutUrl }
async function startSafepay(req, res) {
  try {
    if (activeGateway() !== 'safepay') return res.status(400).json({ message: `Safepay is switched off. The active gateway is ${GATEWAY_NAME[activeGateway()]}.` });
    const order = await loadPayableOrder(req, res);
    if (!order) return undefined;

    // SECURITY: amount comes from the saved order total.
    const tracker = await safepay.createTracker(order.total);
    order.paymentMethod = 'Safepay';
    order.payment = { tracker, txnRefNo: null, responseCode: 'STARTED', responseMessage: 'Checkout opened', paidAt: null };
    await order.save();

    const base = serverBase(req);
    const checkoutUrl = safepay.checkoutUrl({
      tracker,
      orderId: String(order._id),
      redirectUrl: `${base}/api/payments/safepay/return?order=${order._id}`,
      cancelUrl: `${base}/api/payments/safepay/cancel?order=${order._id}`,
    });
    return res.status(200).json({ checkoutUrl, tracker });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    return handleError(res, error);
  }
}

// Small page shown in the phone's browser after checkout.
function resultPage(res, status, ok, title, text) {
  const color = ok ? '#15803D' : '#B91C1C';
  return res.status(status).type('html').send(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 20px;background:#f8fafc">
<div style="font-size:64px;color:${color}">${ok ? '&#10004;' : '&#10008;'}</div>
<h1 style="color:${color};font-size:24px">${title}</h1><p style="color:#475569;font-size:16px">${text}</p>
<p style="color:#94a3b8;font-size:14px">You can close this page and go back to the Restaurant App.</p></body></html>`);
}

// GET or POST /api/payments/safepay/return?order=<id>   (Safepay sends tracker + sig)
// No login token here (it is the browser, not the app) — the HMAC signature is the proof.
async function safepayReturn(req, res) {
  try {
    const p = { ...req.query, ...(req.body || {}) };
    const tracker = p.tracker || p.beacon;
    const sig = p.sig || p.signature;
    const reference = p.reference || p.ref || null;

    const order = await Order.findById(p.order || p.order_id).catch(() => null);
    if (!order) return resultPage(res, 404, false, 'Order not found', 'We could not find this order.');
    if (!safepay.verifySignature(tracker, sig)) {
      return resultPage(res, 401, false, 'Payment not verified', 'The payment signature did not match, so the order was not marked as paid.');
    }
    // SECURITY: the tracker must be the one this server created for THIS order.
    if (order.payment?.tracker !== tracker) {
      return resultPage(res, 400, false, 'Payment not verified', 'This payment belongs to a different order.');
    }
    if (order.paymentStatus !== 'Paid') {
      order.paymentStatus = 'Paid';
      order.payment = {
        tracker,
        txnRefNo: reference || tracker,
        responseCode: 'PAID',
        responseMessage: 'Paid via Safepay sandbox',
        paidAt: new Date(),
      };
      await order.save();
    }
    return resultPage(res, 200, true, 'Payment successful', `Order #${String(order._id).slice(-6).toUpperCase()} is paid.`);
  } catch (error) {
    console.error(error);
    return resultPage(res, 500, false, 'Something went wrong', 'Please try again from the app.');
  }
}

// GET /api/payments/safepay/cancel?order=<id>
async function safepayCancel(req, res) {
  try {
    const order = await Order.findById(req.query.order).catch(() => null);
    if (order && order.paymentStatus !== 'Paid') {
      order.paymentStatus = 'Failed';
      order.set('payment.responseCode', 'CANCELLED');
      order.set('payment.responseMessage', 'Payment cancelled by customer');
      await order.save();
    }
  } catch (error) {
    console.error(error);
  }
  return resultPage(res, 200, false, 'Payment cancelled', 'No money was taken. You can try again from the app.');
}


// ---------------- Braintree (Drop-in card form, sandbox) ----------------
const CHECKOUT_MINUTES = 15;
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// POST /api/payments/braintree/:id  → { checkoutUrl }   (logged-in customer)
async function startBraintree(req, res) {
  try {
    if (activeGateway() !== 'braintree') return res.status(400).json({ message: `Braintree is switched off. The active gateway is ${GATEWAY_NAME[activeGateway()]}.` });
    if (!braintree.getConfig().ready) return res.status(503).json({ message: 'Braintree is not configured on the server. Add the BRAINTREE_* keys to server/.env.' });
    const order = await loadPayableOrder(req, res);
    if (!order) return undefined;

    // SECURITY: a random one-time token, valid for 15 minutes, instead of putting the login token in a URL.
    const checkoutToken = crypto.randomBytes(24).toString('hex');
    order.paymentMethod = 'Braintree';
    order.payment = {
      tracker: null,
      txnRefNo: null,
      responseCode: 'STARTED',
      responseMessage: 'Checkout opened',
      paidAt: null,
      checkoutToken,
      checkoutExpires: new Date(Date.now() + CHECKOUT_MINUTES * 60 * 1000),
    };
    await order.save();

    const checkoutUrl = `${serverBase(req)}/api/payments/braintree/checkout?order=${order._id}&t=${checkoutToken}`;
    return res.status(200).json({ checkoutUrl });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    return handleError(res, error);
  }
}

// Checks the one-time link. Returns the order, or null after sending an error page/JSON.
async function loadCheckoutOrder(orderId, token, res, asJson) {
  const sendFail = (status, title, text) => (asJson ? res.status(status).json({ message: text }) : resultPage(res, status, false, title, text));
  const order = await Order.findById(orderId).select('+payment.checkoutToken').catch(() => null);
  const saved = order?.payment?.checkoutToken;
  const tokenOk =
    saved && typeof token === 'string' && token.length === saved.length && crypto.timingSafeEqual(Buffer.from(saved), Buffer.from(token));
  if (!order || !tokenOk) return sendFail(401, 'Link not valid', 'This payment link is not valid. Start the payment again from the app.') && null;
  if (order.paymentStatus === 'Paid') return sendFail(409, 'Already paid', 'This order is already paid.') && null;
  if (!order.payment.checkoutExpires || order.payment.checkoutExpires < new Date()) {
    return sendFail(410, 'Link expired', 'This payment link has expired. Start the payment again from the app.') && null;
  }
  return order;
}

// GET /api/payments/braintree/checkout?order=<id>&t=<token>   (opened in the phone's browser)
async function braintreeCheckoutPage(req, res) {
  try {
    const order = await loadCheckoutOrder(req.query.order, req.query.t, res, false);
    if (!order) return undefined;
    const clientToken = await braintree.clientToken();
    const short = String(order._id).slice(-6).toUpperCase();
    const amount = Number(order.total).toLocaleString('en-PK');
    return res.status(200).type('html').send(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pay order #${short}</title>
<script src="https://js.braintreegateway.com/web/dropin/1.48.0/js/dropin.min.js"></script>
<style>body{font-family:system-ui,sans-serif;background:#f8fafc;margin:0;padding:24px 16px;color:#0f172a}
.card{background:#fff;border-radius:16px;padding:20px;max-width:460px;margin:0 auto;box-shadow:0 2px 12px rgba(0,0,0,.08)}
h1{font-size:20px;margin:0 0 4px}.muted{color:#64748b;font-size:14px;margin:0}.amount{font-size:30px;font-weight:800;color:#C2410C;margin:10px 0}
.badge{display:inline-block;background:#DCFCE7;color:#15803D;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px}
button{width:100%;padding:14px;border:0;border-radius:12px;background:#C2410C;color:#fff;font-size:16px;font-weight:700;margin-top:8px}
button:disabled{opacity:.6}#msg{margin-top:12px;font-size:15px;text-align:center}</style></head>
<body><div class="card"><h1>Restaurant App</h1><p class="muted">Order #${short}</p>
<div class="amount">Rs ${escapeHtml(amount)}</div><span class="badge">BRAINTREE SANDBOX · test card only</span>
<div id="dropin"></div><button id="pay" disabled>Loading…</button><div id="msg"></div></div>
<script>
var btn=document.getElementById('pay'),msg=document.getElementById('msg');
braintree.dropin.create({authorization:${JSON.stringify(clientToken)},container:'#dropin',card:{cardholderName:{required:false}}},function(err,inst){
 if(err){msg.textContent='Could not load the card form: '+err.message;return;}
 btn.disabled=false;btn.textContent='Pay Rs ${escapeHtml(amount)}';
 btn.onclick=function(){btn.disabled=true;btn.textContent='Paying…';msg.textContent='';
  inst.requestPaymentMethod(function(e,payload){
   if(e){btn.disabled=false;btn.textContent='Pay Rs ${escapeHtml(amount)}';msg.textContent=e.message;return;}
   fetch('/api/payments/braintree/pay',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({order:${JSON.stringify(String(order._id))},t:${JSON.stringify(req.query.t)},nonce:payload.nonce})})
   .then(function(r){return r.json().then(function(d){return {ok:r.ok,d:d};});})
   .then(function(x){
    if(x.ok){document.querySelector('.card').innerHTML='<div style="text-align:center"><div style="font-size:64px;color:#15803D">&#10004;</div><h1 style="color:#15803D">Payment successful</h1><p class="muted">Transaction ID: '+x.d.transactionId+'</p><p class="muted">You can close this page and go back to the Restaurant App.</p></div>';}
    else{btn.disabled=false;btn.textContent='Try again';msg.style.color='#B91C1C';msg.textContent=x.d.message||'Payment failed';inst.clearSelectedPaymentMethod();}
   }).catch(function(){btn.disabled=false;btn.textContent='Try again';msg.textContent='Network error. Please try again.';});
  });};
});
</script></body></html>`);
  } catch (error) {
    console.error(error);
    return resultPage(res, error.status || 500, false, 'Something went wrong', error.message || 'Please try again from the app.');
  }
}

// POST /api/payments/braintree/pay   Body: { order, t, nonce }
async function braintreePay(req, res) {
  try {
    const { order: orderId, t, nonce } = req.body || {};
    if (typeof nonce !== 'string' || !nonce) return res.status(400).json({ message: 'Card details are missing' });
    const order = await loadCheckoutOrder(orderId, t, res, true);
    if (!order) return undefined;

    // SECURITY: amount = total saved on the server.
    const result = await braintree.sale({ amountRupees: order.total, nonce, orderId: order._id });
    order.paymentMethod = 'Braintree';
    order.paymentStatus = result.ok ? 'Paid' : 'Failed';
    order.set('payment.txnRefNo', result.transactionId);
    order.set('payment.responseCode', result.status);
    order.set('payment.responseMessage', result.message);
    order.set('payment.paidAt', result.ok ? new Date() : null);
    if (result.ok) {
      order.set('payment.checkoutToken', null); // link cannot be used again
      order.set('payment.checkoutExpires', null);
    }
    await order.save();
    return res.status(result.ok ? 200 : 402).json({
      message: result.ok ? 'Payment successful' : `Payment failed: ${result.message}`,
      transactionId: result.transactionId,
      status: result.status,
    });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    return handleError(res, error);
  }
}

module.exports = {
  gatewayStatus,
  payWithJazzCash,
  startSafepay,
  safepayReturn,
  safepayCancel,
  startBraintree,
  braintreeCheckoutPage,
  braintreePay,
  activeGateway,
};
