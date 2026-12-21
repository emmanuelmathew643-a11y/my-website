// In-memory store for password-reset codes.
//
// Security properties:
//  - codes are random 6-digit numbers generated with a CSPRNG (never Math.random)
//  - only a bcrypt HASH of the code is kept, so a store dump does not reveal it
//  - codes expire after 10 minutes
//  - a wrong guess is counted, and the code is destroyed after 5 failures
//  - resends are rate limited (60s cooldown, max 5 per hour per account)

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const REQUEST_WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;

const records = new Map();

// Periodically drop expired records so the map cannot grow forever.
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of records) {
    if (rec.expiresAt <= now) records.delete(key);
  }
}, 60 * 1000);
if (cleanup.unref) cleanup.unref();

function keyFor(scope, email) {
  return `${scope}:${String(email || '').trim().toLowerCase()}`;
}

function generateCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

// Create (or replace) a reset code for the account. Returns either
// { ok: true, code } or { ok: false, reason, retryAfterSeconds }.
function issueCode(scope, email) {
  const key = keyFor(scope, email);
  const now = Date.now();
  const existing = records.get(key);

  if (existing && existing.sentAt && now - existing.sentAt < RESEND_COOLDOWN_MS) {
    return {
      ok: false,
      reason: 'cooldown',
      retryAfterSeconds: Math.ceil((RESEND_COOLDOWN_MS - (now - existing.sentAt)) / 1000),
    };
  }

  let requestCount = 0;
  let windowStart = now;
  if (existing && now - existing.windowStart < REQUEST_WINDOW_MS) {
    if (existing.requestCount >= MAX_REQUESTS_PER_WINDOW) {
      return {
        ok: false,
        reason: 'rate_limited',
        retryAfterSeconds: Math.ceil((REQUEST_WINDOW_MS - (now - existing.windowStart)) / 1000),
      };
    }
    requestCount = existing.requestCount;
    windowStart = existing.windowStart;
  }

  const code = generateCode();
  records.set(key, {
    codeHash: bcrypt.hashSync(code, 10),
    expiresAt: now + CODE_TTL_MS,
    attempts: 0,
    sentAt: now,
    requestCount: requestCount + 1,
    windowStart,
  });

  return { ok: true, code, expiresInMinutes: CODE_TTL_MS / 60000 };
}

// Returns { ok: true } or { ok: false, reason, attemptsLeft? }.
function verifyCode(scope, email, code) {
  const key = keyFor(scope, email);
  const rec = records.get(key);
  const now = Date.now();

  if (!rec || rec.expiresAt <= now) {
    records.delete(key);
    return { ok: false, reason: 'invalid' };
  }

  if (rec.attempts >= MAX_VERIFY_ATTEMPTS) {
    records.delete(key);
    return { ok: false, reason: 'too_many_attempts' };
  }

  const matches = bcrypt.compareSync(String(code || ''), rec.codeHash);
  if (!matches) {
    rec.attempts += 1;
    if (rec.attempts >= MAX_VERIFY_ATTEMPTS) {
      records.delete(key);
      return { ok: false, reason: 'too_many_attempts' };
    }
    return { ok: false, reason: 'invalid', attemptsLeft: MAX_VERIFY_ATTEMPTS - rec.attempts };
  }

  return { ok: true };
}

function clearCode(scope, email) {
  records.delete(keyFor(scope, email));
}

module.exports = {
  issueCode,
  verifyCode,
  clearCode,
  CODE_TTL_MS,
  MAX_VERIFY_ATTEMPTS,
};
