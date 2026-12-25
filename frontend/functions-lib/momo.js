// Cloudflare Workers port of backend/utils/momoApi.js (Web-standard fetch + btoa).

export function getMomoConfig(env = {}) {
  const momoEnv = String(env.MOMO_ENV || 'sandbox').toLowerCase();
  const isProd = momoEnv === 'production';
  const subscriptionKey = String(env.MOMO_SUBSCRIPTION_KEY || '').trim();
  const apiUser = String(env.MOMO_API_USER || '').trim();
  const apiKey = String(env.MOMO_API_KEY || '').trim();
  const baseUrl = String(
    env.MOMO_BASE_URL ||
      (isProd ? 'https://proxy.momoapi.mtn.com' : 'https://sandbox.momodeveloper.mtn.com')
  ).replace(/\/$/, '');
  const targetEnv = String(env.MOMO_TARGET_ENV || (isProd ? 'mtnrwanda' : 'sandbox'));
  const historyUrl = String(env.MOMO_HISTORY_URL || '').trim();
  const isConfigured = Boolean(subscriptionKey && apiUser && apiKey);
  const hasLiveHistory = Boolean(isConfigured && historyUrl);

  return {
    momoEnv,
    isProd,
    subscriptionKey,
    apiUser,
    apiKey,
    baseUrl,
    targetEnv,
    historyUrl,
    isConfigured,
    hasLiveHistory,
  };
}

export function normalizeMsisdn(input) {
  const digits = String(input || '').replace(/[^\d]/g, '');
  if (digits.startsWith('250')) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `250${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith('7')) return `250${digits}`;
  return digits;
}

export function isValidRwandaMsisdn(msisdn) {
  return /^2507\d{8}$/.test(msisdn);
}

async function getResponseError(response) {
  const text = await response.text();
  try {
    const data = JSON.parse(text);
    return data.message || data.error || data.error_description || text;
  } catch {
    return text || response.statusText;
  }
}

async function getAccessToken(cfg) {
  if (!cfg.isConfigured) throw new Error('MTN MoMo credentials are not configured.');
  const credentials = btoa(`${cfg.apiUser}:${cfg.apiKey}`);
  const response = await fetch(`${cfg.baseUrl}/collection/token/`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
    },
  });
  if (!response.ok) {
    const err = await getResponseError(response);
    throw new Error(`MoMo authentication failed (${response.status}): ${err}`);
  }
  const data = await response.json();
  if (!data.access_token) throw new Error('MTN did not return an access token.');
  return data.access_token;
}

export async function verifyMomoAccountHolder(env, msisdn) {
  const cfg = getMomoConfig(env);
  const normalized = normalizeMsisdn(msisdn);
  if (!isValidRwandaMsisdn(normalized)) {
    return { success: false, error: 'A valid Rwanda MoMo number is required.' };
  }
  if (!cfg.isConfigured) {
    return {
      success: false,
      error: 'MTN MoMo API credentials are not configured yet (add MOMO_SUBSCRIPTION_KEY, MOMO_API_USER, and MOMO_API_KEY in Cloudflare Pages Secrets).',
    };
  }
  try {
    const token = await getAccessToken(cfg);
    const response = await fetch(
      `${cfg.baseUrl}/collection/v1_0/accountholder/msisdn/${normalized}/basicuserinfo`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
          'X-Target-Environment': cfg.targetEnv,
        },
      }
    );
    if (!response.ok) {
      const err = await getResponseError(response);
      return { success: false, msisdn: normalized, error: `MTN verification failed (${response.status}): ${err}` };
    }
    const data = await response.json();
    const name = data.name || [data.given_name, data.family_name].filter(Boolean).join(' ') || 'MoMo account holder';
    return { success: true, msisdn: normalized, name };
  } catch (error) {
    return { success: false, msisdn: normalized, error: error.message };
  }
}

function normalizeTransaction(transaction) {
  const direction = String(transaction.type || transaction.direction || '').toLowerCase() === 'received' ? 'received' : 'sent';
  return {
    external_reference: String(
      transaction.external_reference || transaction.reference || transaction.transactionId || transaction.id || `MOMO-${Date.now()}-${Math.floor(Math.random() * 1e6)}`
    ),
    type: direction,
    amount: Number(transaction.amount || 0),
    currency: transaction.currency || 'RWF',
    party: transaction.party || transaction.payer || transaction.payee || transaction.counterparty || 'MoMo user',
    description:
      transaction.description ||
      transaction.note ||
      (direction === 'received' ? 'Money received via MTN MoMo' : 'Money sent via MTN MoMo'),
    channel: transaction.channel || 'MTN Mobile Money (*182#)',
    occurred_at: transaction.occurred_at || transaction.date || new Date().toISOString(),
  };
}

export async function fetchMomoRecentTransactions(env, { phone, limit = 10 } = {}) {
  const cfg = getMomoConfig(env);
  if (!cfg.hasLiveHistory) return [];
  try {
    const token = await getAccessToken(cfg);
    const sep = cfg.historyUrl.includes('?') ? '&' : '?';
    const url = `${cfg.historyUrl}${sep}msisdn=${encodeURIComponent(phone || '')}&limit=${encodeURIComponent(limit)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
        'X-Target-Environment': cfg.targetEnv,
      },
    });
    if (!response.ok) return [];
    const data = await response.json();
    const list = Array.isArray(data) ? data : data.transactions || data.data || [];
    return list.map(normalizeTransaction);
  } catch {
    return [];
  }
}
