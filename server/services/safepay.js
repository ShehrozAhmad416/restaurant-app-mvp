const crypto = require('crypto');

// Safepay hosted checkout — SANDBOX (temporary, while JazzCash sandbox is down).
// Flow: server creates a "tracker" → app opens Safepay's checkout page →
// Safepay sends the customer back to our /return URL with { tracker, sig } →
// server checks sig = HMAC-SHA256(secretKey, tracker) before marking the order Paid.

function getConfig() {
  const env = process.env.SAFEPAY_ENV || 'sandbox';
  const config = {
    env,
    apiKey: process.env.SAFEPAY_PUBLIC_KEY, // "API key" / public key from the Safepay dashboard
    secret: process.env.SAFEPAY_SECRET_KEY,
    apiBase: env === 'production' ? 'https://api.getsafepay.com' : 'https://sandbox.api.getsafepay.com',
    checkoutBase: env === 'production' ? 'https://www.getsafepay.com' : 'https://sandbox.api.getsafepay.com',
    // If the checkout page shows Rs 14.50 instead of Rs 1,450, set this to 100 in .env
    amountMultiplier: Number(process.env.SAFEPAY_AMOUNT_MULTIPLIER) || 1,
  };
  config.ready = Boolean(config.apiKey && config.secret);
  return config;
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Step 1: ask Safepay for a tracker for this amount (rupees).
async function createTracker(amountRupees) {
  const config = getConfig();
  if (!config.ready) throw fail('Safepay is not configured on the server. Add the SAFEPAY_* keys to server/.env.', 503);

  let data;
  try {
    const response = await fetch(`${config.apiBase}/order/v1/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client: config.apiKey,
        amount: Math.round(amountRupees * config.amountMultiplier * 100) / 100,
        currency: 'PKR',
        environment: config.env,
      }),
    });
    data = await response.json();
  } catch (err) {
    throw fail('Could not reach Safepay. Check the internet connection and try again.', 502);
  }
  const token = data?.data?.token;
  if (!token) throw fail(`Safepay did not create a payment: ${data?.status?.message || JSON.stringify(data?.status || data)}`, 502);
  return token;
}

// Step 2: the hosted checkout page the customer opens.
function checkoutUrl({ tracker, orderId, redirectUrl, cancelUrl }) {
  const { checkoutBase, env } = getConfig();
  const params = new URLSearchParams({
    env,
    beacon: tracker,
    source: 'custom',
    order_id: orderId,
    redirect_url: redirectUrl,
    cancel_url: cancelUrl,
  });
  return `${checkoutBase}/components?${params.toString()}`;
}

// Step 3: prove the redirect really came from Safepay.
function verifySignature(tracker, sig) {
  const { secret } = getConfig();
  if (!secret || !tracker || !sig) return false;
  const expected = crypto.createHmac('sha256', secret).update(tracker).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(sig).toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { getConfig, createTracker, checkoutUrl, verifySignature };
