const braintree = require('braintree');

// Braintree (PayPal) — SANDBOX.
// Flow: app asks the server to start → server gives a one-time checkout link →
// the phone's browser opens our checkout page, which shows Braintree's Drop-in card form →
// Braintree turns the card into a one-time "nonce" → server charges the nonce
// for the order total saved on the server (never an amount sent by the phone).

let cachedGateway = null;

function getConfig() {
  const env = (process.env.BRAINTREE_ENV || 'sandbox').toLowerCase();
  const config = {
    env,
    merchantId: process.env.BRAINTREE_MERCHANT_ID,
    publicKey: process.env.BRAINTREE_PUBLIC_KEY,
    privateKey: process.env.BRAINTREE_PRIVATE_KEY,
    // Optional: a merchant account whose currency is PKR (Settings → Business → Merchant Accounts).
    // Empty = the account's default merchant account (often USD in the sandbox).
    merchantAccountId: (process.env.BRAINTREE_MERCHANT_ACCOUNT_ID || '').trim() || undefined,
  };
  config.ready = Boolean(config.merchantId && config.publicKey && config.privateKey);
  return config;
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function gateway() {
  const config = getConfig();
  if (!config.ready) throw fail('Braintree is not configured on the server. Add the BRAINTREE_* keys to server/.env.', 503);
  if (!cachedGateway) {
    cachedGateway = new braintree.BraintreeGateway({
      environment: config.env === 'production' ? braintree.Environment.Production : braintree.Environment.Sandbox,
      merchantId: config.merchantId,
      publicKey: config.publicKey,
      privateKey: config.privateKey,
    });
  }
  return cachedGateway;
}

// Token the Drop-in form needs to talk to Braintree (safe to send to the browser).
async function clientToken() {
  try {
    const { merchantAccountId } = getConfig();
    const response = await gateway().clientToken.generate(merchantAccountId ? { merchantAccountId } : {});
    return response.clientToken;
  } catch (err) {
    if (err.status) throw err;
    throw fail(`Could not reach Braintree: ${err.message}`, 502);
  }
}

// Charge the card nonce. Returns { ok, transactionId, status, message }.
async function sale({ amountRupees, nonce, orderId }) {
  let result;
  try {
    result = await gateway().transaction.sale({
      amount: Number(amountRupees).toFixed(2),
      paymentMethodNonce: nonce,
      orderId: String(orderId),
      ...(getConfig().merchantAccountId ? { merchantAccountId: getConfig().merchantAccountId } : {}),
      options: { submitForSettlement: true },
    });
  } catch (err) {
    if (err.status) throw err;
    throw fail(`Could not reach Braintree: ${err.message}`, 502);
  }
  const tx = result.transaction;
  return {
    currency: tx?.currencyIsoCode || null,
    ok: Boolean(result.success),
    transactionId: tx?.id || null,
    status: tx?.status || 'failed',
    message: result.success ? 'Paid via Braintree sandbox' : tx?.processorResponseText || result.message || 'Payment failed',
  };
}

module.exports = { getConfig, clientToken, sale };
