const jwt = require('jsonwebtoken');
const { db } = require('../database/init');
require('dotenv').config();

// Single source of truth for the signing secret. Every route must sign and
// verify through this module so the keys can never drift apart.
const DEV_FALLBACK_SECRET = 'student_hub_rwanda_secret_key_2024';
// Values that are publicly known (they ship in this repo) and therefore useless
// as real secrets. Production refuses to start if the key is one of these.
const INSECURE_SECRETS = new Set([
  DEV_FALLBACK_SECRET,
  'student_hub_secret',
  'secret',
  'changeme',
]);
let JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || INSECURE_SECRETS.has(JWT_SECRET)) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is missing or set to a known default. Set a strong, unique JWT_SECRET before deploying.');
  }
  JWT_SECRET = JWT_SECRET || DEV_FALLBACK_SECRET;
  console.warn('[security] JWT_SECRET is not set to a strong value — using the development fallback. Set a strong JWT_SECRET before deploying.');
}

// Only the algorithm we issue with is accepted, so tokens can never be
// downgraded to "none" or verified with an unexpected algorithm.
const JWT_ALGORITHM = 'HS256';

function signToken(payload, expiresIn) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn, algorithm: JWT_ALGORITHM });
}

// Verify a JWT issued by this server. Used for access tokens and for the
// short-lived password-reset tokens.
function verifyToken(token, options = {}) {
  return jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM], ...options });
}

function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'No token provided' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    // A password-reset token must never be usable as a session token.
    if (decoded.purpose) {
      return res.status(401).json({ success: false, error: 'Invalid or expired token' });
    }
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}

// Optional auth - sets req.user if token present but doesn't fail
function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = verifyToken(token);
      if (!decoded.purpose) req.user = decoded;
    }
  } catch (err) {
    // ignore invalid token
  }
  next();
}

// Admin-only guard. The caller must be authenticated with a token that carries
// the admin claim AND still have a matching admin record. Never trust an email
// string supplied by the client.
function adminOnly(req, res, next) {
  if (!req.user || req.user.isAdmin !== true) {
    return res.status(403).json({ success: false, error: 'Admin access required' });
  }
  const store = db.getStore();
  const admin = (store.admins || []).find(a => a.id === req.user.id);
  if (!admin) {
    return res.status(403).json({ success: false, error: 'Admin access required' });
  }
  req.admin = admin;
  next();
}

// Premium middleware - requires the user to have an active premium subscription
function premiumMiddleware(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    if (user.subscription?.plan !== 'premium') {
      return res.status(403).json({
        success: false,
        error: 'Premium membership required. Upgrade to Premium to add or delete listings.'
      });
    }
    next();
  } catch (err) {
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

module.exports = {
  authMiddleware,
  optionalAuth,
  adminOnly,
  premiumMiddleware,
  signToken,
  verifyToken,
  JWT_SECRET,
  JWT_ALGORITHM,
};
