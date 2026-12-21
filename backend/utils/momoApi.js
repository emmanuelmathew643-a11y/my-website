
/**
 * MTN Mobile Money (MoMo) API Integration — Rwanda
 *
 * Features:
 * 1. MTN API authentication
 * 2. MoMo account-holder verification
 * 3. Request to Pay
 * 4. Payment status verification
 * 5. Optional authorized transaction-history provider
 * 6. Simulated transaction history for development
 *
 * Environment variables:
 *
 * MOMO_ENV              sandbox | production
 * MOMO_BASE_URL         Optional API base URL
 * MOMO_SUBSCRIPTION_KEY MTN Collections subscription key
 * MOMO_API_USER         MTN API user ID
 * MOMO_API_KEY          MTN API key
 * MOMO_TARGET_ENV       sandbox | mtnrwanda
 * MOMO_CURRENCY         Currency approved for your MTN environment
 * MOMO_HISTORY_URL      Optional authorized history API
 */

const crypto = require('crypto');

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const MOMO_ENV = (process.env.MOMO_ENV || 'sandbox').toLowerCase();

const IS_PRODUCTION = MOMO_ENV === 'production';

const MOMO_SUBSCRIPTION_KEY =
  process.env.MOMO_SUBSCRIPTION_KEY || '';

const MOMO_API_USER =
  process.env.MOMO_API_USER || '';

const MOMO_API_KEY =
  process.env.MOMO_API_KEY || '';

const MOMO_BASE_URL =
  process.env.MOMO_BASE_URL ||
  (IS_PRODUCTION
    ? 'https://proxy.momoapi.mtn.com'
    : 'https://sandbox.momodeveloper.mtn.com');

const MOMO_TARGET_ENV =
  process.env.MOMO_TARGET_ENV ||
  (IS_PRODUCTION ? 'mtnrwanda' : 'sandbox');

// MTN's sandbox accepts EUR. Production uses the currency approved
// for the configured market (RWF for the Rwanda integration).
const MOMO_CURRENCY =
  (process.env.MOMO_CURRENCY || (IS_PRODUCTION ? 'RWF' : 'EUR'))
    .toUpperCase();

const MOMO_HISTORY_URL =
  process.env.MOMO_HISTORY_URL || '';

const isConfigured = Boolean(
  MOMO_SUBSCRIPTION_KEY &&
  MOMO_API_USER &&
  MOMO_API_KEY
);

const hasLiveHistory = Boolean(
  isConfigured && MOMO_HISTORY_URL
);

// --------------------------------------------------
// HELPER: API ERROR MESSAGE
// --------------------------------------------------

async function getResponseError(response) {
  const text = await response.text();

  try {
    const data = JSON.parse(text);

    return (
      data.message ||
      data.error ||
      data.error_description ||
      text
    );
  } catch {
    return text || response.statusText;
  }
}

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

async function getAccessToken() {
  if (!isConfigured) {
    throw new Error('MTN MoMo credentials are not configured.');
  }

  const credentials = Buffer
    .from(`${MOMO_API_USER}:${MOMO_API_KEY}`)
    .toString('base64');

  const response = await fetch(
    `${MOMO_BASE_URL}/collection/token/`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Ocp-Apim-Subscription-Key': MOMO_SUBSCRIPTION_KEY
      }
    }
  );

  if (!response.ok) {
    const error = await getResponseError(response);

    throw new Error(
      `MoMo authentication failed (${response.status}): ${error}`
    );
  }

  const data = await response.json();

  if (!data.access_token) {
    throw new Error('MTN did not return an access token.');
  }

  return data.access_token;
}

// --------------------------------------------------
// PHONE NUMBER NORMALIZATION
// --------------------------------------------------

/**
 * 0788123456      -> 250788123456
 * 788123456       -> 250788123456
 * +250 788 123456 -> 250788123456
 */

function normalizeMsisdn(input) {
  const digits = String(input || '').replace(/[^\d]/g, '');

  if (digits.startsWith('250')) {
    return digits;
  }

  if (digits.startsWith('0') && digits.length === 10) {
    return `250${digits.slice(1)}`;
  }

  if (digits.length === 9 && digits.startsWith('7')) {
    return `250${digits}`;
  }

  return digits;
}

function isValidRwandaMsisdn(msisdn) {
  return /^2507\d{8}$/.test(msisdn);
}

// --------------------------------------------------
// ACCOUNT HOLDER VERIFICATION
// --------------------------------------------------

async function verifyAccountHolder(msisdn) {
  const normalized = normalizeMsisdn(msisdn);

  if (!isValidRwandaMsisdn(normalized)) {
    return {
      success: false,
      error: 'A valid Rwanda MoMo number is required.'
    };
  }

  if (!isConfigured) {
    return {
      success: false,
      error: 'MTN MoMo credentials are not configured.'
    };
  }

  try {
    const token = await getAccessToken();

    const response = await fetch(
      `${MOMO_BASE_URL}/collection/v1_0/accountholder/msisdn/${normalized}/basicuserinfo`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Ocp-Apim-Subscription-Key': MOMO_SUBSCRIPTION_KEY,
          'X-Target-Environment': MOMO_TARGET_ENV
        }
      }
    );

    if (!response.ok) {
      const error = await getResponseError(response);

      return {
        success: false,
        msisdn: normalized,
        error: `MTN verification failed (${response.status}): ${error}`
      };
    }

    const data = await response.json();

    const name =
      data.name ||
      [data.given_name, data.family_name]
        .filter(Boolean)
        .join(' ') ||
      'MoMo account holder';

    return {
      success: true,
      msisdn: normalized,
      name
    };

  } catch (error) {
    return {
      success: false,
      msisdn: normalized,
      error: error.message
    };
  }
}

// --------------------------------------------------
// REQUEST TO PAY
// --------------------------------------------------

/**
 * Request a payment from a customer's MTN MoMo wallet.
 *
 * IMPORTANT:
 * HTTP 202 means accepted for processing.
 * It does NOT mean the payment succeeded.
 *
 * Always verify the final status using
 * getRequestToPayStatus().
 */

async function requestToPay({
  msisdn,
  amount,
  externalId,
  message
} = {}) {
  if (!isConfigured) {
    throw new Error('MTN MoMo credentials are not configured.');
  }

  const normalized = normalizeMsisdn(msisdn);

  if (!isValidRwandaMsisdn(normalized)) {
    throw new Error('Please provide a valid Rwanda MoMo number.');
  }

  const numericAmount = Number(amount);

  if (
    !Number.isFinite(numericAmount) ||
    numericAmount <= 0
  ) {
    throw new Error('A valid payment amount is required.');
  }

  if (
    !externalId ||
    String(externalId).trim().length === 0
  ) {
    throw new Error('An external payment ID is required.');
  }

  if (!MOMO_CURRENCY) {
    throw new Error('MTN payment currency is not configured.');
  }

  const referenceId = crypto.randomUUID();

  const token = await getAccessToken();

  const payload = {
    amount: String(amount),
    currency: MOMO_CURRENCY,
    externalId: String(externalId),

    payer: {
      partyIdType: 'MSISDN',
      partyId: normalized
    },

    payerMessage:
      message || 'Student Hub Premium subscription',

    payeeNote: 'Student Hub Premium',

    transferType: 'CUSTOM_PAYMENT'
  };

  const response = await fetch(
    `${MOMO_BASE_URL}/collection/v1_0/requesttopay`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Reference-Id': referenceId,
        'X-Target-Environment': MOMO_TARGET_ENV,
        'Ocp-Apim-Subscription-Key': MOMO_SUBSCRIPTION_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    }
  );

  if (response.status !== 202) {
    const error = await getResponseError(response);

    throw new Error(
      `MTN payment request failed (${response.status}): ${error}`
    );
  }

  return {
    success: true,
    referenceId,
    externalId: String(externalId),
    msisdn: normalized,
    amount: numericAmount,
    currency: MOMO_CURRENCY,
    status: 'PENDING',
    message: 'Payment request accepted. Waiting for customer approval.'
  };
}

// --------------------------------------------------
// PAYMENT STATUS VERIFICATION
// --------------------------------------------------

/**
 * Retrieve the actual payment status from MTN.
 *
 * Possible statuses:
 * PENDING
 * SUCCESSFUL
 * FAILED
 *
 * Only SUCCESSFUL should be considered for Premium activation,
 * after validating the payment record and expected amount/currency.
 */

async function getRequestToPayStatus(referenceId) {
  if (!isConfigured) {
    throw new Error('MTN MoMo credentials are not configured.');
  }

  const uuidV4Regex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (
    typeof referenceId !== 'string' ||
    !uuidV4Regex.test(referenceId)
  ) {
    throw new Error('Invalid MTN payment reference ID.');
  }

  const token = await getAccessToken();

  const response = await fetch(
    `${MOMO_BASE_URL}/collection/v1_0/requesttopay/${encodeURIComponent(referenceId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Ocp-Apim-Subscription-Key': MOMO_SUBSCRIPTION_KEY,
        'X-Target-Environment': MOMO_TARGET_ENV
      }
    }
  );

  if (!response.ok) {
    const error = await getResponseError(response);

    throw new Error(
      `MTN status check failed (${response.status}): ${error}`
    );
  }

  const data = await response.json();

  return {
    referenceId,
    status: String(data.status || 'UNKNOWN').toUpperCase(),
    amount: data.amount,
    currency: data.currency,
    financialTransactionId:
      data.financialTransactionId || null,
    reason: data.reason || null,
    raw: data
  };
}

// --------------------------------------------------
// NORMALIZE TRANSACTIONS
// --------------------------------------------------

function normalizeTransaction(transaction) {
  const direction =
    (
      transaction.type ||
      transaction.direction ||
      ''
    ).toLowerCase() === 'received'
      ? 'received'
      : 'sent';

  return {
    external_reference: String(
      transaction.external_reference ||
      transaction.reference ||
      transaction.transactionId ||
      transaction.id ||
      `MOMO-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
    ),

    type: direction,

    amount: Number(transaction.amount || 0),

    currency: transaction.currency || 'RWF',

    party:
      transaction.party ||
      transaction.payer ||
      transaction.payee ||
      transaction.counterparty ||
      'MoMo user',

    description:
      transaction.description ||
      transaction.note ||
      (
        direction === 'received'
          ? 'Money received via MTN MoMo'
          : 'Money sent via MTN MoMo'
      ),

    channel:
      transaction.channel ||
      'MTN Mobile Money (*182#)',

    occurred_at:
      transaction.occurred_at ||
      transaction.date ||
      new Date().toISOString()
  };
}

// --------------------------------------------------
// FETCH RECENT TRANSACTION HISTORY
// --------------------------------------------------

async function fetchRecentTransactions({
  phone,
  limit = 10
} = {}) {
  if (!hasLiveHistory) {
    // No authorized live-history provider is connected. Return an empty list
    // rather than fabricated data so the app never shows fake transactions.
    return [];
  }

  try {
    const token = await getAccessToken();

    const separator = MOMO_HISTORY_URL.includes('?')
      ? '&'
      : '?';

    const url =
      `${MOMO_HISTORY_URL}${separator}` +
      `msisdn=${encodeURIComponent(phone || '')}` +
      `&limit=${encodeURIComponent(limit)}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Ocp-Apim-Subscription-Key': MOMO_SUBSCRIPTION_KEY,
        'X-Target-Environment': MOMO_TARGET_ENV
      }
    });

    if (!response.ok) {
      const error = await getResponseError(response);

      throw new Error(
        `MoMo history request failed (${response.status}): ${error}`
      );
    }

    const data = await response.json();

    const list = Array.isArray(data)
      ? data
      : data.transactions || data.data || [];

    return list.map(normalizeTransaction);

  } catch (error) {
    console.error(
      '[momoApi] Live transaction history failed:',
      error.message
    );

    return [];
  }
}

// --------------------------------------------------
// EXPORTS
// --------------------------------------------------

module.exports = {
  // Configuration
  isConfigured,
  hasLiveHistory,
  MOMO_TARGET_ENV,
  MOMO_CURRENCY,

  // Authentication
  getAccessToken,

  // Phone utilities
  normalizeMsisdn,
  isValidRwandaMsisdn,

  // Account verification
  verifyAccountHolder,

  // Payment collection
  requestToPay,
  getRequestToPayStatus,

  // Transaction history
  fetchRecentTransactions,
  normalizeTransaction
};
