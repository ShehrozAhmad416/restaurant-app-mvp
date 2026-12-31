const crypto = require('crypto');

// JazzCash Mobile Wallet (MWALLET) payment — SANDBOX.
// Keys come from your JazzCash sandbox merchant account (sandbox.jazzcash.com.pk),
// saved in server/.env. They never go to the mobile app.

const DEFAULT_URL =
  'https://sandbox.jazzcash.com.pk/ApplicationAPI/API/2.0/Purchase/DoMWalletTransaction';

function getConfig() {
  const config = {
    merchantId: process.env.JAZZCASH_MERCHANT_ID,
    password: process.env.JAZZCASH_PASSWORD,
    salt: process.env.JAZZCASH_INTEGRITY_SALT,
    url: process.env.JAZZCASH_API_URL || DEFAULT_URL,
  };
  config.ready = Boolean(config.merchantId && config.password && config.salt);
  return config;
}

// "20261229153045" (yyyyMMddHHmmss, Pakistan time)
function pkTimestamp(date) {
  const pk = new Date(date.getTime() + 5 * 60 * 60 * 1000); // UTC+5
  return pk.toISOString().replace(/[-:T]/g, '').slice(0, 14);
}

// pp_SecureHash: take every non-empty pp_* field (except pp_SecureHash),
// sort by field name, join the VALUES with "&", put the integrity salt in
// front, then HMAC-SHA256 with the salt as the key.
function secureHash(fields, salt) {
  const message = Object.keys(fields)
    .filter((key) => key.startsWith('pp') && key !== 'pp_SecureHash')
    .sort()
    .map((key) => fields[key])
    .filter((value) => value !== undefined && value !== null && String(value) !== '')
    .join('&');
  return crypto.createHmac('sha256', salt).update(`${salt}&${message}`).digest('hex').toUpperCase();
}

/**
 * Charges a JazzCash mobile wallet.
 * amountRupees: the order total in rupees (JazzCash wants paisa, so ×100).
 * Returns { ok, code, message, txnRefNo, raw }.
 */
async function chargeWallet({ amountRupees, mobileNumber, cnicLast6, billReference, description }) {
  const config = getConfig();
  if (!config.ready) {
    const error = new Error('JazzCash is not configured on the server. Add the JAZZCASH_* keys to server/.env.');
    error.status = 503;
    throw error;
  }

  const now = new Date();
  const txnRefNo = `T${pkTimestamp(now)}${Math.floor(Math.random() * 90 + 10)}`; // max 20 chars, unique
  const fields = {
    pp_Language: 'EN',
    pp_MerchantID: config.merchantId,
    pp_SubMerchantID: '',
    pp_Password: config.password,
    pp_TxnRefNo: txnRefNo,
    pp_MobileNumber: mobileNumber,
    pp_CNIC: cnicLast6,
    pp_Amount: String(Math.round(amountRupees * 100)),
    pp_DiscountedAmount: '',
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: pkTimestamp(now),
    pp_BillReference: billReference,
    pp_Description: description,
    pp_TxnExpiryDateTime: pkTimestamp(new Date(now.getTime() + 60 * 60 * 1000)), // +1 hour
    ppmpf_1: '',
    ppmpf_2: '',
    ppmpf_3: '',
    ppmpf_4: '',
    ppmpf_5: '',
  };
  fields.pp_SecureHash = secureHash(fields, config.salt);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let data;
  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
      signal: controller.signal,
    });
    data = await response.json();
  } catch (err) {
    const error = new Error('Could not reach JazzCash. Check the internet connection and try again.');
    error.status = 502;
    throw error;
  } finally {
    clearTimeout(timer);
  }

  return {
    ok: data?.pp_ResponseCode === '000',
    code: data?.pp_ResponseCode || 'NO_CODE',
    message: data?.pp_ResponseMessage || 'No message from JazzCash',
    txnRefNo,
    raw: data,
  };
}

module.exports = { chargeWallet, secureHash, getConfig };
