// Security helpers: HTTP hardening headers, in-memory rate limiting / lockout,
// and input validation used by the admin routes.

// ---------- HTTP security headers ----------
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(self), camera=(self), payment=(self)');
  // Allow Google Sign-In OAuth popups to post credentials back to the opener tab on mobile/desktop.
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  // Only send HSTS when served over HTTPS.
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.removeHeader('X-Powered-By');
  next();
}

// ---------- Generic in-memory rate limiter ----------
function createRateLimiter({ windowMs = 60000, max = 60, message = 'Too many requests. Please slow down.' } = {}) {
  const hits = new Map();

  // Periodic cleanup so the map does not grow unbounded.
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, rec] of hits) {
      if (rec.resetAt <= now) hits.delete(key);
    }
  }, windowMs);
  if (timer.unref) timer.unref();

  return function rateLimiter(req, res, next) {
    const key = req.ip || req.connection?.remoteAddress || 'unknown';
    const now = Date.now();
    let rec = hits.get(key);
    if (!rec || rec.resetAt <= now) {
      rec = { count: 0, resetAt: now + windowMs };
      hits.set(key, rec);
    }
    rec.count++;
    const remaining = Math.max(0, max - rec.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    if (rec.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((rec.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, error: message });
    }
    next();
  };
}

// ---------- Admin login: failed-attempt lockout ----------
const LOCKOUT = {
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000, // 15 minutes
  lockMs: 15 * 60 * 1000,   // lock for 15 minutes
};

const loginAttempts = new Map();

function loginKey(req) {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const email = String(req.body?.email || '').trim().toLowerCase();
  return `${ip}|${email}`;
}

// Blocks the request early if this ip+email is currently locked out.
function adminLoginGuard(req, res, next) {
  const key = loginKey(req);
  const rec = loginAttempts.get(key);
  const now = Date.now();
  if (rec && rec.lockedUntil && rec.lockedUntil > now) {
    const mins = Math.ceil((rec.lockedUntil - now) / 60000);
    return res.status(429).json({
      success: false,
      error: `Too many failed attempts. Account temporarily locked. Try again in ${mins} minute(s).`,
      locked: true,
      retryAfterMinutes: mins,
    });
  }
  req._loginKey = key;
  next();
}

function recordFailedLogin(key) {
  if (!key) return { remainingAttempts: LOCKOUT.maxAttempts };
  const now = Date.now();
  let rec = loginAttempts.get(key);
  if (!rec || now - rec.firstAt > LOCKOUT.windowMs) {
    rec = { count: 0, firstAt: now, lockedUntil: 0 };
  }
  rec.count++;
  if (rec.count >= LOCKOUT.maxAttempts) {
    rec.lockedUntil = now + LOCKOUT.lockMs;
    rec.count = 0;
    rec.firstAt = now;
  }
  loginAttempts.set(key, rec);
  return {
    remainingAttempts: rec.lockedUntil ? 0 : Math.max(0, LOCKOUT.maxAttempts - rec.count),
    locked: !!rec.lockedUntil && rec.lockedUntil > now,
  };
}

function clearLoginAttempts(key) {
  if (key) loginAttempts.delete(key);
}

// ---------- Input validation ----------
function validatePassword(password) {
  if (!password || typeof password !== 'string') return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters long';
  if (!/[A-Za-z]/.test(password)) return 'Password must contain at least one letter';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
  return null;
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

module.exports = {
  securityHeaders,
  createRateLimiter,
  adminLoginGuard,
  recordFailedLogin,
  clearLoginAttempts,
  validatePassword,
  isValidEmail,
  LOCKOUT,
};
