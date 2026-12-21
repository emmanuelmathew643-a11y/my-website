const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, signToken, verifyToken } = require('../middleware/auth');
const { createRateLimiter, validatePassword, isValidEmail } = require('../middleware/security');
const { issueCode, verifyCode, clearCode } = require('../utils/passwordReset');
const { sendResetCodeEmail } = require('../utils/mailer');
const {
  generateReferralCode,
  assignMissingReferralCodes,
  processQualifiedReferrals
} = require('../utils/referrals');

const router = express.Router();

// Credential endpoints get a much stricter budget than the general API limiter
// so passwords cannot be brute-forced at high speed.
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many attempts. Please wait a few minutes and try again.'
});

// Password reset has its own budget so it cannot be used to spam an inbox or
// brute-force codes, without eating into the normal sign-in allowance.
const resetLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many password reset attempts. Please wait a few minutes and try again.'
});

const MAX_FIELD_LENGTH = 120;

function tooLong(value, max = MAX_FIELD_LENGTH) {
  return typeof value === 'string' && value.length > max;
}

// ---------- Google sign-in verification ----------
// The client must prove it is Google by sending an ID token (credential) or an
// access token. We verify it with Google and read the profile from Google's
// response — never from the request body, which the client fully controls.
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';

async function verifyGoogleIdentity({ id_token, access_token }) {
  const isTrustedAudience = (aud) => !GOOGLE_CLIENT_ID || aud === GOOGLE_CLIENT_ID;
  const isVerifiedEmail = (value) => String(value) === 'true' || value === true;

  try {
    if (id_token) {
      const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(id_token)}`);
      if (!resp.ok) return null;
      const info = await resp.json();
      if (!isTrustedAudience(info.aud) || !info.email || !isVerifiedEmail(info.email_verified)) return null;
      return {
        email: String(info.email).toLowerCase(),
        name: info.name || String(info.email).split('@')[0],
        avatar: info.picture || ''
      };
    }

    if (access_token) {
      // tokeninfo confirms the token was issued to this application
      const infoResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(access_token)}`);
      if (!infoResp.ok) return null;
      const info = await infoResp.json();
      const aud = info.aud || info.audience || info.issued_to;
      if (!isTrustedAudience(aud)) return null;
      const verified = info.email_verified !== undefined ? info.email_verified : info.verified_email;
      if (!info.email || !isVerifiedEmail(verified)) return null;

      // Enrich with the profile Google reports for this token
      let name = info.name || '';
      let avatar = info.picture || '';
      try {
        const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${access_token}` }
        });
        if (profileResp.ok) {
          const profile = await profileResp.json();
          name = profile.name || name;
          avatar = profile.picture || avatar;
        }
      } catch (err) {
        // Profile enrichment is best-effort; the verified email is enough.
      }

      const email = String(info.email).toLowerCase();
      return { email, name: name || email.split('@')[0], avatar };
    }
  } catch (err) {
    console.error('[auth/google] Failed verifying token with Google:', err.message);
    return null;
  }

  return null;
}

// Record that `user` was referred by the owner of `code` (if the code is valid).
function linkReferral(store, user, rawCode) {
  if (!rawCode) return;
  const code = String(rawCode).trim().toUpperCase();
  if (!code) return;
  const referrer = store.users.find((u) => u.referral_code === code && u.id !== user.id);
  if (!referrer) return;

  user.referred_by = referrer.id;
  if (!Array.isArray(store.referrals)) store.referrals = [];
  store.referrals.push({
    id: uuidv4(),
    referrer_id: referrer.id,
    referred_user_id: user.id,
    code,
    status: 'pending',
    created_at: new Date().toISOString()
  });
}

// Register
router.post('/register', authLimiter, (req, res) => {
  try {
    const store = db.getStore();
    const ps = store.platform_settings || {};

    if (ps.maintenance_mode) {
      return res.status(503).json({ success: false, error: 'The platform is currently under maintenance. Please try again soon.' });
    }
    if (ps.allow_registrations === false) {
      return res.status(403).json({ success: false, error: 'New student registrations are currently paused by administration.' });
    }

    const { name, email, password, university, program, year, referral_code } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, error: 'Name, email, and password are required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address' });
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ success: false, error: passwordError });
    }
    if (tooLong(name) || tooLong(email) || tooLong(university) || tooLong(program)) {
      return res.status(400).json({ success: false, error: 'One of the submitted fields is too long.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = store.users.find(u => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return res.status(400).json({ success: false, error: 'Email already registered' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const userId = uuidv4();
    const usedCodes = new Set(store.users.map((u) => u.referral_code).filter(Boolean));
    const newUser = {
      id: userId,
      name: String(name).trim(),
      email: cleanEmail,
      password: hashedPassword,
      university: university || '',
      program: program || '',
      year: year || 'Y1',
      city: 'Kigali',
      country: 'Rwanda',
      phone: '',
      avatar: '',
      status: 'active',
      verification: { type: null, status: 'unverified' },
      subscription: { plan: 'free', status: 'active', upgraded_at: null },
      referral_code: generateReferralCode(usedCodes),
      created_at: new Date().toISOString()
    };
    store.users.push(newUser);

    // Credit the referrer if a valid referral code was supplied
    linkReferral(store, newUser, referral_code);

    // Create default budget
    store.budgets.push({
      id: uuidv4(),
      user_id: userId,
      balance: 0,
      monthly_budget: 0,
      currency: 'RWF',
      updated_at: new Date().toISOString()
    });

    // Create default settings
    store.settings.push({
      id: uuidv4(),
      user_id: userId,
      theme: 'light',
      font_size: 'medium',
      language: 'en',
      country: 'Rwanda',
      notifications_enabled: 1,
      email_notifications: 1
    });

    db.save();

    const token = signToken({ id: userId, email: cleanEmail }, '7d');
    const { password: _, ...userData } = newUser;
    res.json({ success: true, data: { user: { ...userData, hasPassword: true }, token } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Login
router.post('/login', authLimiter, (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required' });
    }
    const store = db.getStore();
    const cleanEmail = String(email).trim().toLowerCase();
    const user = store.users.find(u => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }
    if (!user.password || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    const token = signToken({ id: user.id, email: user.email }, '7d');
    const { password: pw, ...userData } = user;
    res.json({ success: true, data: { user: { ...userData, hasPassword: Boolean(pw) }, token } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---------- Password reset (email code) ----------
// Flow: request a code -> verify the code -> set a new password.
//  * Only emails that already belong to an account are accepted.
//  * Codes are 6 digits, hashed at rest, expire in 10 minutes and die after
//    5 wrong guesses.
//  * Verifying a code returns a short-lived "reset token" (10 min) which is
//    the only thing accepted by the final step, and which cannot be used as a
//    normal session token (authMiddleware rejects any token with a purpose).

// Step 1: request a reset code by email
router.post('/forgot-password', resetLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const store = db.getStore();
    const user = store.users.find(u => u.email && u.email.toLowerCase() === cleanEmail);

    // Only registered accounts can reset a password.
    if (!user) {
      return res.status(404).json({ success: false, error: 'No account is registered with that email address.' });
    }
    // Google-only accounts have no password to reset.
    if (!user.password) {
      return res.status(400).json({ success: false, error: 'This account uses Google sign-in. Please continue with Google instead.' });
    }

    const issued = issueCode('user', cleanEmail);
    if (!issued.ok) {
      const message = issued.reason === 'cooldown'
        ? `Please wait ${issued.retryAfterSeconds}s before requesting another code.`
        : 'Too many reset requests. Please try again later.';
      return res.status(429).json({ success: false, error: message, retry_after: issued.retryAfterSeconds });
    }

    const { delivered } = await sendResetCodeEmail(cleanEmail, issued.code, {
      expiresInMinutes: issued.expiresInMinutes,
    });

    const data = { sent: true, email: cleanEmail, expires_in_minutes: issued.expiresInMinutes };
    // Only when no real email went out (local dev without SMTP) do we surface
    // the code, so the flow stays testable. Never in production.
    if (!delivered && process.env.NODE_ENV !== 'production') data.dev_code = issued.code;

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Step 2: verify the code and receive a short-lived reset token
router.post('/verify-reset-code', resetLimiter, (req, res) => {
  try {
    const { email, code } = req.body;
    if (!isValidEmail(email) || !code) {
      return res.status(400).json({ success: false, error: 'Email and code are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const store = db.getStore();
    const user = store.users.find(u => u.email && u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return res.status(404).json({ success: false, error: 'No account is registered with that email address.' });
    }

    const result = verifyCode('user', cleanEmail, String(code).trim());
    if (!result.ok) {
      const message = result.reason === 'too_many_attempts'
        ? 'Too many incorrect codes. Please request a new one.'
        : 'That code is incorrect or has expired.';
      return res.status(400).json({ success: false, error: message, attempts_left: result.attemptsLeft });
    }

    clearCode('user', cleanEmail);
    const reset_token = signToken(
      { id: user.id, email: user.email, purpose: 'password_reset', scope: 'user' },
      '10m'
    );
    res.json({ success: true, data: { reset_token } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Step 3: set the new password using the reset token
router.post('/reset-password', resetLimiter, (req, res) => {
  try {
    const { reset_token, password } = req.body;
    if (!reset_token || !password) {
      return res.status(400).json({ success: false, error: 'Reset token and new password are required.' });
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ success: false, error: passwordError });
    }

    let decoded;
    try {
      decoded = verifyToken(reset_token);
    } catch (err) {
      return res.status(400).json({ success: false, error: 'This reset session has expired. Please request a new code.' });
    }
    if (decoded.purpose !== 'password_reset' || decoded.scope !== 'user') {
      return res.status(400).json({ success: false, error: 'Invalid reset request.' });
    }

    const store = db.getStore();
    const user = store.users.find(u => u.id === decoded.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    user.password = bcrypt.hashSync(password, 10);
    clearCode('user', user.email);
    db.save();

    res.json({ success: true, data: { message: 'Password updated successfully. You can now sign in.' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Google Authentication
// The client proves its identity with a Google-issued token. We never trust
// profile fields (email/name/avatar) from the request body — a forged body
// would otherwise let anyone sign in as any email address.
router.post('/google', authLimiter, async (req, res) => {
  try {
    const { id_token, access_token, referral_code } = req.body;

    const profile = await verifyGoogleIdentity({ id_token, access_token });
    if (!profile) {
      return res.status(401).json({ success: false, error: 'Could not verify your Google account. Please try again.' });
    }

    const email = profile.email;
    const store = db.getStore();
    let user = store.users.find(u => u.email.toLowerCase() === email);

    if (!user) {
      // Auto-create user for Google sign in
      const userId = uuidv4();
      const usedCodes = new Set(store.users.map((u) => u.referral_code).filter(Boolean));
      user = {
        id: userId,
        name: profile.name || email.split('@')[0],
        email,
        password: '',
        university: '',
        program: '',
        year: 'Y1',
        city: 'Kigali',
        country: 'Rwanda',
        phone: '',
        avatar: profile.avatar || '',
        status: 'active',
        verification: { type: null, status: 'unverified' },
        subscription: { plan: 'free', status: 'active', upgraded_at: null },
        referral_code: generateReferralCode(usedCodes),
        created_at: new Date().toISOString()
      };
      store.users.push(user);

      // Credit the referrer if a valid referral code was supplied
      linkReferral(store, user, referral_code);

      // Default empty budget (matches standard registration)
      store.budgets.push({
        id: uuidv4(),
        user_id: userId,
        balance: 0,
        monthly_budget: 0,
        currency: 'RWF',
        updated_at: new Date().toISOString()
      });

      // Default settings
      store.settings.push({
        id: uuidv4(),
        user_id: userId,
        theme: 'light',
        font_size: 'medium',
        language: 'en',
        country: 'Rwanda',
        notifications_enabled: 1,
        email_notifications: 1
      });

      db.save();
    }

    const token = signToken({ id: user.id, email: user.email }, '7d');
    const { password: pw, ...userData } = user;
    res.json({ success: true, data: { user: { ...userData, hasPassword: Boolean(pw) }, token } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get Profile
router.get('/profile', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    // Keep referral codes fresh and grant any Premium rewards that are now due
    const codesAdded = assignMissingReferralCodes(store);
    const rewarded = processQualifiedReferrals(store);
    if (codesAdded || rewarded.length) db.save();

    const { password: pw, ...userData } = user;
    res.json({ success: true, data: { ...userData, hasPassword: Boolean(pw) } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update Profile
router.put('/profile', authMiddleware, (req, res) => {
  try {
    const { name, university, program, year, city, phone, country, avatar, looking_for_roommate, roommate_budget, roommate_move_in, roommate_note } = req.body;
    const store = db.getStore();
    const userIndex = store.users.findIndex(u => u.id === req.user.id);
    if (userIndex === -1) return res.status(404).json({ success: false, error: 'User not found' });

    store.users[userIndex] = {
      ...store.users[userIndex],
      name: name !== undefined ? name : store.users[userIndex].name,
      university: university !== undefined ? university : store.users[userIndex].university,
      program: program !== undefined ? program : store.users[userIndex].program,
      year: year !== undefined ? year : store.users[userIndex].year,
      city: city !== undefined ? city : store.users[userIndex].city,
      phone: phone !== undefined ? phone : store.users[userIndex].phone,
      country: country !== undefined ? country : store.users[userIndex].country,
      avatar: avatar !== undefined ? avatar : store.users[userIndex].avatar,
      looking_for_roommate: looking_for_roommate !== undefined ? !!looking_for_roommate : store.users[userIndex].looking_for_roommate,
      roommate_budget: roommate_budget !== undefined ? String(roommate_budget) : store.users[userIndex].roommate_budget,
      roommate_move_in: roommate_move_in !== undefined ? roommate_move_in : store.users[userIndex].roommate_move_in,
      roommate_note: roommate_note !== undefined ? roommate_note : store.users[userIndex].roommate_note,
    };
    db.save();

    const { password: pw, ...userData } = store.users[userIndex];
    res.json({ success: true, data: { ...userData, hasPassword: Boolean(pw) } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Change Password
router.put('/change-password', authMiddleware, (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword) {
      return res.status(400).json({ success: false, error: 'New password is required' });
    }
    const pwError = validatePassword(newPassword);
    if (pwError) {
      return res.status(400).json({ success: false, error: pwError });
    }

    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    if (user.password) {
      if (!currentPassword) {
        return res.status(400).json({ success: false, error: 'Current password is required' });
      }
      if (!bcrypt.compareSync(currentPassword, user.password)) {
        return res.status(400).json({ success: false, error: 'Current password is incorrect' });
      }
    }

    user.password = bcrypt.hashSync(newPassword, 10);
    db.save();

    res.json({ success: true, data: { message: 'Password updated successfully' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Verify User — users can no longer self-verify. Real-life verification is
// submitted via POST /api/verification/request and approved by an admin.
router.put('/verify', authMiddleware, (req, res) => {
  return res.status(403).json({
    success: false,
    error: 'Verification requires admin review. Submit your details and documents through the Verification page.'
  });
});

// Cancel own Premium subscription — any authenticated user can cancel their OWN plan
router.put('/cancel-subscription', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const userIndex = store.users.findIndex(u => u.id === req.user.id);
    if (userIndex === -1) return res.status(404).json({ success: false, error: 'User not found' });

    store.users[userIndex].subscription = {
      plan: 'free',
      status: 'active',
      billing_cycle: null,
      amount: 0,
      currency: 'RWF',
      payment_method: null,
      transaction_id: null,
      upgraded_at: null,
      expires_at: null
    };

    db.save();

    const { password: _, ...userData } = store.users[userIndex];
    res.json({ success: true, data: userData });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Upgrade to Premium — ADMIN ONLY (regular users must pay via /api/payments)
router.put('/upgrade', authMiddleware, (req, res) => {
  try {
    const { plan } = req.body;

    const store = db.getStore();
    const admin = (store.admins || []).find(a => a.id === req.user.id);
    if (!admin) {
      return res.status(403).json({
        success: false,
        error: 'Only admins can manually upgrade accounts. Please pay via the Premium page.'
      });
    }

    const userIndex = store.users.findIndex(u => u.id === req.user.id);
    if (userIndex === -1) return res.status(404).json({ success: false, error: 'User not found' });

    if (plan === 'premium') {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      store.users[userIndex].subscription = {
        plan: 'premium',
        status: 'active',
        billing_cycle: 'monthly',
        amount: 5000,
        currency: 'RWF',
        payment_method: 'admin',
        transaction_id: `SHR-ADMIN-${Math.floor(100000 + Math.random() * 900000)}`,
        upgraded_at: now.toISOString(),
        expires_at: expiresAt.toISOString()
      };
    } else {
      store.users[userIndex].subscription = {
        plan: 'free',
        status: 'active',
        billing_cycle: null,
        amount: 0,
        currency: 'RWF',
        payment_method: null,
        transaction_id: null,
        upgraded_at: null,
        expires_at: null
      };
    }

    db.save();

    const { password: _, ...userData } = store.users[userIndex];
    res.json({ success: true, data: userData });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
