const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, adminOnly, signToken, verifyToken } = require('../middleware/auth');
const {
  adminLoginGuard,
  recordFailedLogin,
  clearLoginAttempts,
  validatePassword,
  isValidEmail,
  createRateLimiter,
} = require('../middleware/security');
const { issueCode, verifyCode, clearCode } = require('../utils/passwordReset');
const { sendResetCodeEmail } = require('../utils/mailer');
const { handleUpload } = require('./upload');

const router = express.Router();

// ---------- Helpers ----------
// Every /api/admin route (except /login) requires a valid admin token. The
// shared adminOnly guard verifies the isAdmin claim and that the account still
// exists in the store, so a stale or tampered token cannot be reused.
const adminMiddleware = adminOnly;

function logAudit(adminId, action, resource, details = '') {
  const store = db.getStore();
  if (!store.audit_logs) store.audit_logs = [];
  store.audit_logs.unshift({
    id: uuidv4(),
    admin_id: adminId,
    action,
    resource,
    details,
    timestamp: new Date().toISOString()
  });
  if (store.audit_logs.length > 500) store.audit_logs = store.audit_logs.slice(0, 500);
  db.save();
}

function getMonthKey(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function last6Months() {
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function last12Months() {
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function stripPassword(u) {
  if (!u) return u;
  const { password, ...rest } = u;
  return rest;
}

// ===== ADMIN AUTH =====

// POST /api/admin/login
router.post('/login', adminLoginGuard, (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, error: 'Email and password required' });

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPass = String(password).trim();

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address' });
    }

    const store = db.getStore();
    const admins = store.admins || [];
    let admin = admins.find(a => a.email && a.email.toLowerCase() === cleanEmail);

    // Development-only convenience bootstrap. Production admin credentials are
    // created during database initialisation from environment variables.
    const isDevelopmentBootstrap = process.env.NODE_ENV !== 'production'
      && cleanEmail === 'admin@studenthub.rw' && cleanPass === 'Admin@2024';
    if (!admin && admins.length === 0 && isDevelopmentBootstrap) {
      admin = {
        id: uuidv4(),
        name: 'Super Admin',
        email: 'admin@studenthub.rw',
        password: bcrypt.hashSync('Admin@2024', 10),
        role: 'super_admin',
        created_at: new Date().toISOString(),
        last_login: null,
      };
      store.admins = [admin];
      db.save();
    }

    const fail = (message) => {
      const state = recordFailedLogin(req._loginKey);
      logAudit('system', 'LOGIN_FAILED', 'admin', `Failed admin login for ${cleanEmail} from ${req.ip}`);
      return res.status(401).json({
        success: false,
        error: state.locked
          ? 'Too many failed attempts. Account temporarily locked for 15 minutes.'
          : message,
        remainingAttempts: state.remainingAttempts,
        locked: state.locked,
      });
    };

    if (!admin) return fail('Invalid admin credentials');

    const isValid = admin.password ? bcrypt.compareSync(cleanPass, admin.password) : false;
    if (!isValid) return fail('Invalid admin credentials');

    // Successful login clears the lockout counter.
    clearLoginAttempts(req._loginKey);

    admin.last_login = new Date().toISOString();
    db.save();

    const token = signToken({ id: admin.id, email: admin.email, isAdmin: true }, '8h');
    const { password: _, ...adminData } = admin;
    logAudit(admin.id, 'LOGIN', 'admin', `Admin ${admin.email} logged in`);
    res.json({ success: true, data: { user: adminData, token } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ---------- Admin password reset (email code) ----------
// Same rules as the user flow: only an email that already belongs to an admin
// account is accepted, codes are hashed and expire, and the code is exchanged
// for a short-lived reset token that the final step consumes.
const adminResetLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many password reset attempts. Please wait a few minutes and try again.',
});

// Step 1: request a reset code
router.post('/forgot-password', adminResetLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const store = db.getStore();
    const admin = (store.admins || []).find(a => a.email && a.email.toLowerCase() === cleanEmail);

    // Only existing admin accounts may request a reset.
    if (!admin) {
      return res.status(404).json({ success: false, error: 'No administrator account is registered with that email address.' });
    }

    const issued = issueCode('admin', cleanEmail);
    if (!issued.ok) {
      const message = issued.reason === 'cooldown'
        ? `Please wait ${issued.retryAfterSeconds}s before requesting another code.`
        : 'Too many reset requests. Please try again later.';
      return res.status(429).json({ success: false, error: message, retry_after: issued.retryAfterSeconds });
    }

    const { delivered } = await sendResetCodeEmail(cleanEmail, issued.code, {
      expiresInMinutes: issued.expiresInMinutes,
    });

    logAudit('system', 'PASSWORD_RESET_REQUESTED', 'admin', `Reset code requested for ${cleanEmail} from ${req.ip}`);

    const data = { sent: true, email: cleanEmail, expires_in_minutes: issued.expiresInMinutes };
    if (!delivered && process.env.NODE_ENV !== 'production') data.dev_code = issued.code;
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// Step 2: verify the code, return a short-lived reset token
router.post('/verify-reset-code', adminResetLimiter, (req, res) => {
  try {
    const { email, code } = req.body;
    if (!isValidEmail(email) || !code) {
      return res.status(400).json({ success: false, error: 'Email and code are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const store = db.getStore();
    const admin = (store.admins || []).find(a => a.email && a.email.toLowerCase() === cleanEmail);
    if (!admin) {
      return res.status(404).json({ success: false, error: 'No administrator account is registered with that email address.' });
    }

    const result = verifyCode('admin', cleanEmail, String(code).trim());
    if (!result.ok) {
      const message = result.reason === 'too_many_attempts'
        ? 'Too many incorrect codes. Please request a new one.'
        : 'That code is incorrect or has expired.';
      return res.status(400).json({ success: false, error: message, attempts_left: result.attemptsLeft });
    }

    clearCode('admin', cleanEmail);
    const reset_token = signToken(
      { id: admin.id, email: admin.email, purpose: 'password_reset', scope: 'admin' },
      '10m'
    );
    logAudit(admin.id, 'PASSWORD_RESET_VERIFIED', 'admin', `Reset code verified for ${cleanEmail}`);
    res.json({ success: true, data: { reset_token } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// Step 3: set the new password
router.post('/reset-password', adminResetLimiter, (req, res) => {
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
    if (decoded.purpose !== 'password_reset' || decoded.scope !== 'admin') {
      return res.status(400).json({ success: false, error: 'Invalid reset request.' });
    }

    const store = db.getStore();
    const admin = (store.admins || []).find(a => a.id === decoded.id);
    if (!admin) {
      return res.status(404).json({ success: false, error: 'Administrator not found.' });
    }

    admin.password = bcrypt.hashSync(password, 10);
    clearCode('admin', admin.email);
    db.save();

    logAudit(admin.id, 'PASSWORD_RESET', 'admin', `Admin password changed for ${admin.email}`);
    res.json({ success: true, data: { message: 'Password updated successfully. You can now sign in.' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// GET /api/admin/profile
router.get('/profile', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    let admin = (store.admins || []).find(a => a.id === req.user.id || (a.email && a.email.toLowerCase() === (req.user.email || '').toLowerCase()));
    if (!admin) {
      admin = { id: req.user.id || 'admin', name: 'Super Admin', email: req.user.email || 'admin@studenthub.rw', role: 'super_admin' };
    }
    res.json({ success: true, data: stripPassword(admin) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== OVERVIEW STATS =====

// GET /api/admin/stats
router.get('/stats', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const users = store.users || [];
    const houses = store.houses || [];
    const products = store.products || [];
    const communities = store.communities || [];
    const opportunities = store.opportunities || [];
    const applications = store.applications || [];

    const premiumUsers = users.filter(u => u.subscription?.plan === 'premium');
    const totalRevenue = premiumUsers.reduce((sum, u) => {
      const cycle = u.subscription?.billing_cycle;
      return sum + (cycle === 'yearly' ? 130000 : 5000);
    }, 0);

    const months = last6Months();
    const signupMap = {};
    months.forEach(m => { signupMap[m] = 0; });
    users.forEach(u => {
      const k = getMonthKey(u.created_at);
      if (signupMap[k] !== undefined) signupMap[k]++;
    });

    const revenueMap = {};
    months.forEach(m => { revenueMap[m] = 0; });
    premiumUsers.forEach(u => {
      const k = getMonthKey(u.subscription?.upgraded_at || u.created_at);
      const amt = u.subscription?.billing_cycle === 'yearly' ? 130000 : 5000;
      if (revenueMap[k] !== undefined) revenueMap[k] += amt;
    });

    res.json({
      success: true, data: {
        totalUsers: users.length,
        premiumUsers: premiumUsers.length,
        freeUsers: users.length - premiumUsers.length,
        totalRevenue,
        totalHouses: houses.length,
        totalProducts: products.length,
        totalCommunities: communities.length,
        totalOpportunities: opportunities.length,
        totalApplications: applications.length,
        recentUsers: users.slice(-5).reverse().map(stripPassword),
        recentHouses: houses.slice(-5).reverse(),
        recentProducts: products.slice(-5).reverse(),
        recentOpportunities: opportunities.slice(-5).reverse(),
        monthlySignups: months.map(m => ({ month: m, count: signupMap[m] })),
        revenueByMonth: months.map(m => ({ month: m, amount: revenueMap[m] }))
      }
    });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== USER MANAGEMENT =====

// GET /api/admin/users
router.get('/users', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    let users = (store.users || []).map(stripPassword);
    const { search, plan, status, page = 1, limit = 20 } = req.query;
    if (search) {
      const q = search.toLowerCase();
      users = users.filter(u => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.university?.toLowerCase().includes(q));
    }
    if (plan && plan !== 'all') users = users.filter(u => u.subscription?.plan === plan);
    if (status && status !== 'all') users = users.filter(u => (u.accountStatus || 'active') === status);
    const total = users.length;
    const pages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    users = users.slice(start, start + Number(limit));
    res.json({ success: true, data: { users, total, page: Number(page), pages } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// GET /api/admin/users/:id
router.get('/users/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const user = store.users.find(u => u.id === req.params.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    const housesCount = (store.houses || []).filter(h => h.user_id === user.id).length;
    const productsCount = (store.products || []).filter(p => p.user_id === user.id).length;
    const appsCount = (store.applications || []).filter(a => a.user_id === user.id).length;
    const budget = (store.budgets || []).find(b => b.user_id === user.id);
    res.json({ success: true, data: { ...stripPassword(user), stats: { houses: housesCount, products: productsCount, applications: appsCount }, budget } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/users/:id/status
router.put('/users/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { status } = req.body;
    const store = db.getStore();
    const idx = store.users.findIndex(u => u.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'User not found' });
    store.users[idx].accountStatus = status;
    db.save();
    logAudit(req.user.id, 'UPDATE', 'user', `Set user ${store.users[idx].email} status to ${status}`);
    res.json({ success: true, data: stripPassword(store.users[idx]) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/users/:id/plan
router.put('/users/:id/plan', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { plan } = req.body;
    const store = db.getStore();
    const idx = store.users.findIndex(u => u.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'User not found' });
    store.users[idx].subscription = { ...store.users[idx].subscription, plan, status: 'active', upgraded_at: plan === 'premium' ? new Date().toISOString() : null };
    db.save();
    logAudit(req.user.id, 'UPDATE', 'user', `Changed user ${store.users[idx].email} plan to ${plan}`);
    res.json({ success: true, data: stripPassword(store.users[idx]) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = store.users.findIndex(u => u.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'User not found' });
    const email = store.users[idx].email;
    store.users.splice(idx, 1);
    store.houses = (store.houses || []).filter(h => h.user_id !== req.params.id);
    store.products = (store.products || []).filter(p => p.user_id !== req.params.id);
    store.opportunities = (store.opportunities || []).filter(o => o.user_id !== req.params.id);
    store.favorites = (store.favorites || []).filter(f => f.user_id !== req.params.id);
    db.save();
    logAudit(req.user.id, 'DELETE', 'user', `Deleted user ${email}`);
    res.json({ success: true, data: { message: 'User deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/users/create
router.post('/users/create', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { name, email, password, university, program, year } = req.body;
    const store = db.getStore();
    if (!name || !email) return res.status(400).json({ success: false, error: 'Name and email are required' });
    if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'Please enter a valid email address' });
    if (password) {
      const pwError = validatePassword(password);
      if (pwError) return res.status(400).json({ success: false, error: pwError });
    }
    if (store.users.find(u => u.email && u.email.toLowerCase() === String(email).toLowerCase())) {
      return res.status(400).json({ success: false, error: 'Email already exists' });
    }
    const newUser = { id: uuidv4(), name, email: String(email).trim().toLowerCase(), password: bcrypt.hashSync(password || 'password123', 10), university: university || '', program: program || '', year: year || 'Y1', city: 'Kigali', country: 'Rwanda', phone: '', avatar: '', status: 'active', accountStatus: 'active', subscription: { plan: 'free', status: 'active' }, created_at: new Date().toISOString() };
    store.users.push(newUser);
    store.budgets.push({ id: uuidv4(), user_id: newUser.id, balance: 0, monthly_budget: 0, currency: 'RWF', updated_at: new Date().toISOString() });
    db.save();
    logAudit(req.user.id, 'CREATE', 'user', `Created user ${email}`);
    res.json({ success: true, data: stripPassword(newUser) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== MEDIA UPLOAD =====

// POST /api/admin/upload — admins upload images/videos for listings they create.
router.post('/upload', authMiddleware, adminMiddleware, handleUpload);

// ===== HOUSING MANAGEMENT =====

// GET /api/admin/housing
router.get('/housing', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { search, status, page = 1, limit = 20 } = req.query;
    let houses = (store.houses || []).map(h => {
      const owner = store.users.find(u => u.id === h.user_id);
      return { ...h, ownerName: owner?.name || h.owner_name || 'Admin', ownerEmail: owner?.email || h.contact_email || '' };
    });
    if (search) { const q = search.toLowerCase(); houses = houses.filter(h => h.title?.toLowerCase().includes(q) || h.location?.toLowerCase().includes(q)); }
    if (status && status !== 'all') houses = houses.filter(h => h.status === status);
    const total = houses.length;
    const pages = Math.ceil(total / limit);
    houses = houses.slice((page - 1) * limit, page * limit);
    res.json({ success: true, data: { houses, total, page: Number(page), pages } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/housing (Admin creates a listing on behalf of the platform)
router.post('/housing', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { title, description, price, location, area, rooms, bathrooms, amenities, images, videos, video_url, contact_phone, contact_email, type, status } = req.body;
    if (!title || !description || price === undefined || price === '' || price === null || !location) {
      return res.status(400).json({ success: false, error: 'Title, description, price, and location are required' });
    }
    const store = db.getStore();
    if (!store.houses) store.houses = [];
    const parsedVideos = Array.isArray(videos) ? videos : (typeof videos === 'string' && videos ? [videos] : (video_url ? [video_url] : []));
    const newHouse = {
      id: uuidv4(),
      user_id: req.admin.id,
      owner_name: req.admin.name || 'Student Hub Admin',
      title,
      description,
      price: Number(price),
      currency: 'RWF',
      location,
      area: area || '',
      rooms: Number(rooms) || 1,
      bathrooms: Number(bathrooms) || 1,
      amenities: JSON.stringify(amenities || []),
      images: JSON.stringify(Array.isArray(images) ? images : []),
      videos: JSON.stringify(parsedVideos),
      video_url: video_url || (parsedVideos[0] || ''),
      contact_phone: contact_phone || '',
      contact_email: contact_email || req.admin.email || '',
      status: status || 'available',
      type: type || 'For Rent',
      created_by_admin: true,
      created_at: new Date().toISOString()
    };
    store.houses.unshift(newHouse);
    db.save();
    logAudit(req.user.id, 'CREATE', 'housing', `Admin created housing listing "${title}"`);
    res.json({ success: true, data: newHouse });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/housing/:id/status
router.put('/housing/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.houses || []).findIndex(h => h.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Not found' });
    store.houses[idx].status = req.body.status;
    db.save();
    res.json({ success: true, data: store.houses[idx] });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/housing/:id
router.delete('/housing/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.houses = (store.houses || []).filter(h => h.id !== req.params.id);
    db.save();
    logAudit(req.user.id, 'DELETE', 'housing', `Deleted house ${req.params.id}`);
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== MARKETPLACE MANAGEMENT =====

// GET /api/admin/marketplace
router.get('/marketplace', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { search, category, page = 1, limit = 20 } = req.query;
    let products = (store.products || []).map(p => {
      const seller = store.users.find(u => u.id === p.user_id);
      return { ...p, sellerName: seller?.name || 'Unknown' };
    });
    if (search) { const q = search.toLowerCase(); products = products.filter(p => p.title?.toLowerCase().includes(q)); }
    if (category && category !== 'all') products = products.filter(p => p.category === category);
    const total = products.length;
    products = products.slice((page - 1) * limit, page * limit);
    res.json({ success: true, data: { products, total, page: Number(page), pages: Math.ceil(total / limit) } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/marketplace (Admin creates new marketplace item)
router.post('/marketplace', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { title, category, price, condition, location, description, images, image, phone, contact_phone, featured } = req.body;
    if (!title) return res.status(400).json({ success: false, error: 'Product title is required' });

    const store = db.getStore();
    if (!store.products) store.products = [];

    const resolvedImages = Array.isArray(images) && images.length ? images : (image ? [image] : []);

    const newProduct = {
      id: uuidv4(),
      user_id: req.user.id,
      sellerName: req.user.name || 'Student Hub Admin',
      title: String(title).trim(),
      category: category || 'Other',
      price: Number(price) || 0,
      condition: condition || 'Like New',
      location: location || 'Kigali',
      description: description || '',
      images: JSON.stringify(resolvedImages),
      image: image || resolvedImages[0] || '',
      status: 'available',
      contact_phone: phone || contact_phone || '',
      featured: Boolean(featured),
      created_at: new Date().toISOString()
    };

    store.products.unshift(newProduct);
    db.save();
    logAudit(req.user.id, 'CREATE', 'marketplace', `Admin created product ${newProduct.title}`);
    res.json({ success: true, data: newProduct });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/marketplace/:id/status
router.put('/marketplace/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.products || []).findIndex(p => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Not found' });
    store.products[idx].status = req.body.status;
    db.save();
    res.json({ success: true, data: store.products[idx] });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/marketplace/:id
router.delete('/marketplace/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.products = (store.products || []).filter(p => p.id !== req.params.id);
    db.save();
    logAudit(req.user.id, 'DELETE', 'marketplace', `Deleted product ${req.params.id}`);
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== PREMIUM & SUBSCRIPTIONS =====

// GET /api/admin/subscriptions
router.get('/subscriptions', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const premium = (store.users || []).filter(u => u.subscription?.plan === 'premium').map(stripPassword);
    const totalRevenue = premium.reduce((s, u) => s + (u.subscription?.billing_cycle === 'yearly' ? 130000 : 5000), 0);
    const monthlyCount = premium.filter(u => u.subscription?.billing_cycle !== 'yearly').length;
    const yearlyCount = premium.filter(u => u.subscription?.billing_cycle === 'yearly').length;
    res.json({ success: true, data: { subscribers: premium, totalRevenue, monthlyCount, yearlyCount, total: premium.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/subscriptions/:userId/extend
router.put('/subscriptions/:userId/extend', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = store.users.findIndex(u => u.id === req.params.userId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'User not found' });
    const current = new Date(store.users[idx].subscription?.expires_at || new Date());
    current.setDate(current.getDate() + 30);
    store.users[idx].subscription.expires_at = current.toISOString();
    db.save();
    res.json({ success: true, data: stripPassword(store.users[idx]) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/subscriptions/:userId/cancel
router.put('/subscriptions/:userId/cancel', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = store.users.findIndex(u => u.id === req.params.userId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'User not found' });
    store.users[idx].subscription = { plan: 'free', status: 'active' };
    db.save();
    logAudit(req.user.id, 'UPDATE', 'subscription', `Cancelled premium for user ${store.users[idx].email}`);
    res.json({ success: true, data: stripPassword(store.users[idx]) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// GET /api/admin/referrals - View all student referrals & qualification statuses
router.get('/referrals', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const referrals = (store.referrals || []).map((r) => {
      const referrer = (store.users || []).find((u) => u.id === r.referrer_id);
      const referred = (store.users || []).find((u) => u.id === r.referred_user_id);
      const subRefs = (store.referrals || []).filter((sub) => sub.referrer_id === r.referred_user_id);

      const activeMs = referred ? Date.now() - new Date(referred.created_at).getTime() : 0;
      const usedOneDay = activeMs >= 24 * 60 * 60 * 1000 || Boolean(referred?.simulated_1_day_active) || Boolean(r.simulated_1_day_active);

      return {
        id: r.id,
        code: r.code,
        referrerName: referrer?.name || 'Unknown Referrer',
        referrerEmail: referrer?.email || '',
        referredName: referred?.name || 'Unknown Student',
        referredEmail: referred?.email || '',
        status: r.status,
        joined_at: r.created_at,
        reward_days: r.reward_days || 3,
        rewarded_at: r.rewarded_at || null,
        criteria: {
          account_created: !!referred,
          used_one_day: usedOneDay,
          has_referred_another: subRefs.length >= 1,
          sub_referrals_count: subRefs.length
        }
      };
    });

    const qualifiedCount = referrals.filter((r) => r.status === 'qualified').length;
    const totalFreeDays = qualifiedCount * 3;

    res.json({
      success: true,
      data: {
        referrals,
        total: referrals.length,
        qualifiedCount,
        pendingCount: referrals.length - qualifiedCount,
        totalFreeDays
      }
    });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== PAYMENTS & TRANSACTIONS =====

// GET /api/admin/transactions
router.get('/transactions', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { search, method, page = 1, limit = 20 } = req.query;
    let txns = (store.users || [])
      .filter(u => u.subscription?.transaction_id)
      .map(u => ({
        userId: u.id,
        userName: u.name,
        userEmail: u.email,
        transactionId: u.subscription.transaction_id,
        amount: u.subscription.amount || (u.subscription.billing_cycle === 'yearly' ? 50000 : 5000),
        currency: 'RWF',
        paymentMethod: u.subscription.payment_method || 'momo',
        billing_cycle: u.subscription.billing_cycle,
        upgraded_at: u.subscription.upgraded_at,
        expires_at: u.subscription.expires_at,
        status: 'success'
      }));
    if (search) { const q = search.toLowerCase(); txns = txns.filter(t => t.userName?.toLowerCase().includes(q) || t.transactionId?.toLowerCase().includes(q)); }
    if (method && method !== 'all') txns = txns.filter(t => t.paymentMethod === method);
    const total = txns.length;
    txns = txns.slice((page - 1) * limit, page * limit);
    const totalRevenue = (store.users || []).filter(u => u.subscription?.plan === 'premium').reduce((s, u) => s + (Number(u.subscription?.amount) || (u.subscription?.billing_cycle === 'yearly' ? 50000 : 5000)), 0);
    res.json({ success: true, data: { transactions: txns, total, totalRevenue, page: Number(page), pages: Math.ceil(total / limit) } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== OPPORTUNITIES MANAGEMENT =====

// GET /api/admin/opportunities
router.get('/opportunities', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { search, type, page = 1, limit = 20 } = req.query;
    let opps = (store.opportunities || []).map(o => {
      const poster = store.users.find(u => u.id === o.user_id);
      const appCount = (store.applications || []).filter(a => a.opportunity_id === o.id).length;
      return { ...o, posterName: poster?.name || 'Unknown', applicationsCount: appCount };
    });
    if (search) { const q = search.toLowerCase(); opps = opps.filter(o => o.title?.toLowerCase().includes(q) || o.company?.toLowerCase().includes(q)); }
    if (type && type !== 'all') opps = opps.filter(o => o.type === type);
    const total = opps.length;
    opps = opps.slice((page - 1) * limit, page * limit);
    res.json({ success: true, data: { opportunities: opps, total, page: Number(page), pages: Math.ceil(total / limit) } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/opportunities (Admin creates new opportunity)
router.post('/opportunities', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { title, company, type, location, category, description, requirements, deadline, link, apply_url, featured } = req.body;
    if (!title) return res.status(400).json({ success: false, error: 'Opportunity title is required' });

    const store = db.getStore();
    if (!store.opportunities) store.opportunities = [];

    const newOpp = {
      id: uuidv4(),
      user_id: req.user.id,
      title: String(title).trim(),
      company: String(company || 'Student Hub Partner').trim(),
      type: type || 'Internship',
      location: location || 'Kigali, Rwanda',
      category: category || 'General',
      description: description || '',
      requirements: Array.isArray(requirements) ? requirements : (requirements ? [requirements] : []),
      deadline: deadline || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      link: link || apply_url || '',
      status: 'active',
      featured: Boolean(featured),
      created_at: new Date().toISOString()
    };

    store.opportunities.unshift(newOpp);
    db.save();
    logAudit(req.user.id, 'CREATE', 'opportunities', `Admin created opportunity ${newOpp.title}`);
    res.json({ success: true, data: newOpp });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/opportunities/:id/status
router.put('/opportunities/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.opportunities || []).findIndex(o => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Not found' });
    store.opportunities[idx].status = req.body.status;
    db.save();
    res.json({ success: true, data: store.opportunities[idx] });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/opportunities/:id
router.delete('/opportunities/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.opportunities = (store.opportunities || []).filter(o => o.id !== req.params.id);
    db.save();
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== SERVICES MANAGEMENT =====

// GET /api/admin/services
router.get('/services', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    let services = (store.services || []).map(s => {
      const provider = store.users.find(u => u.id === s.user_id);
      return { ...s, providerName: provider?.name || s.provider_name || 'Unknown' };
    });
    const { search } = req.query;
    if (search) { const q = search.toLowerCase(); services = services.filter(s => s.title?.toLowerCase().includes(q)); }

    // Derive providers from real service listings
    const providerMap = {};
    (store.services || []).forEach(s => {
      const provider = store.users.find(u => u.id === s.user_id);
      const name = provider?.name || s.provider_name || 'Unknown Provider';
      const key = name.toLowerCase();
      if (!providerMap[key]) {
        providerMap[key] = {
          id: s.user_id || name,
          name,
          categories: [],
          listings: 0,
          contact: provider?.phone || s.contact_phone || '',
          email: provider?.email || s.contact_email || '',
          verified: Boolean(provider?.verification?.type)
        };
      }
      if (s.category && !providerMap[key].categories.includes(s.category)) providerMap[key].categories.push(s.category);
      providerMap[key].listings += 1;
    });
    const providers = Object.values(providerMap).sort((a, b) => b.listings - a.listings);

    res.json({ success: true, data: { services, total: services.length, providers, providersTotal: providers.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/services/:id/status
router.put('/services/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.services || []).findIndex(s => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Not found' });
    store.services[idx].status = req.body.status;
    db.save();
    res.json({ success: true, data: store.services[idx] });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/services/:id
router.delete('/services/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.services = (store.services || []).filter(s => s.id !== req.params.id);
    db.save();
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== COMMUNITY MANAGEMENT =====

// GET /api/admin/communities
router.get('/communities', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { search } = req.query;
    let communities = (store.communities || []).map(c => {
      const creator = store.users.find(u => u.id === c.creator_id);
      const memberCount = (store.community_members || []).filter(m => m.community_id === c.id).length;
      return { ...c, creatorName: creator?.name || 'Unknown', memberCount };
    });
    if (search) { const q = search.toLowerCase(); communities = communities.filter(c => c.name?.toLowerCase().includes(q)); }
    res.json({ success: true, data: { communities, total: communities.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/communities/:id/status
router.put('/communities/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.communities || []).findIndex(c => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Not found' });
    store.communities[idx].status = req.body.status;
    db.save();
    res.json({ success: true, data: store.communities[idx] });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/communities/:id
router.delete('/communities/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.communities = (store.communities || []).filter(c => c.id !== req.params.id);
    store.community_members = (store.community_members || []).filter(m => m.community_id !== req.params.id);
    store.community_join_requests = (store.community_join_requests || []).filter(r => r.community_id !== req.params.id);
    store.community_calls = (store.community_calls || []).filter(c => c.community_id !== req.params.id);
    store.messages = (store.messages || []).filter(m => m.community_id !== req.params.id);
    db.save();
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== COMMUNITY CONTENT (posts & comments from real messages) =====

// GET /api/admin/community-content
router.get('/community-content', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { search } = req.query;
    const users = store.users || [];
    const communities = store.communities || [];
    const messages = store.messages || [];

    const userName = (id) => users.find(u => u.id === id)?.name || 'Unknown Student';
    const commName = (id) => communities.find(c => c.id === id)?.name || 'Unknown Community';

    let posts = messages.filter(m => !m.parent_id).map(m => ({
      id: m.id,
      groupName: commName(m.community_id),
      author: userName(m.user_id),
      content: m.content || (Array.isArray(m.attachments) && m.attachments.length ? `[${m.attachments.length} attachment(s)]` : ''),
      date: (m.created_at || '').slice(0, 10),
      createdAt: m.created_at,
    })).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    let comments = messages.filter(m => m.parent_id).map(m => {
      const parent = messages.find(x => x.id === m.parent_id);
      return {
        id: m.id,
        postTitle: (parent?.content || '').slice(0, 60),
        author: userName(m.user_id),
        content: m.content,
        date: (m.created_at || '').slice(0, 10),
        createdAt: m.created_at,
      };
    }).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const flagged = (store.reports || [])
      .filter(r => r.status === 'pending' && String(r.item_type || '').toLowerCase().includes('communit'))
      .map(r => ({
        id: r.id,
        type: 'Post',
        group: r.item_title || 'Community',
        author: r.reported_by || 'Reported user',
        content: r.reason || '',
        flagReason: r.reason || 'Reported by student',
        flaggedBy: 'Student Report',
        date: (r.created_at || '').slice(0, 10),
      }));

    if (search) {
      const q = search.toLowerCase();
      posts = posts.filter(p => p.content?.toLowerCase().includes(q) || p.groupName?.toLowerCase().includes(q) || p.author?.toLowerCase().includes(q));
      comments = comments.filter(c => c.content?.toLowerCase().includes(q) || c.author?.toLowerCase().includes(q));
    }

    res.json({ success: true, data: { posts, comments, flagged, total: posts.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/community-messages/:id  (remove a post or comment)
router.delete('/community-messages/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.messages = (store.messages || []).filter(m => m.id !== req.params.id && m.parent_id !== req.params.id);
    db.save();
    logAudit(req.user.id, 'DELETE', 'community', `Deleted community message ${req.params.id}`);
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== REPORTS & MODERATION =====

// GET /api/admin/reports
router.get('/reports', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { status, type } = req.query;

    const findItem = (r) => {
      const id = r.item_id;
      const collection = String(r.item_type || '').toLowerCase();
      if (collection.includes('hous')) return (store.houses || []).find(h => h.id === id);
      if (collection.includes('product') || collection.includes('market')) return (store.products || []).find(p => p.id === id);
      if (collection.includes('opportun')) return (store.opportunities || []).find(o => o.id === id);
      if (collection.includes('communit')) return (store.communities || []).find(c => c.id === id);
      if (collection.includes('serv')) return (store.services || []).find(s => s.id === id);
      return (store.houses || []).find(h => h.id === id) ||
        (store.products || []).find(p => p.id === id) ||
        (store.opportunities || []).find(o => o.id === id) ||
        (store.services || []).find(s => s.id === id);
    };

    const ownerName = (item) => {
      if (!item) return '';
      const owner = (store.users || []).find(u => u.id === item.user_id);
      return owner ? owner.name : '';
    };

    let reports = (store.reports || []).map(r => {
      const item = findItem(r);
      const reporter = (store.users || []).find(u => u.id === r.reported_by || u.email === r.reported_by);
      return {
        ...r,
        itemTitle: item?.title || item?.name || r.item_id,
        itemOwner: ownerName(item),
        itemLocation: item?.location || '',
        reportedByName: reporter?.name || r.reported_by || 'Student User',
      };
    });

    if (status && status !== 'all') reports = reports.filter(r => r.status === status);
    if (type && type !== 'all') reports = reports.filter(r => String(r.item_type || '').toLowerCase().includes(String(type).toLowerCase()));
    const pending = (store.reports || []).filter(r => r.status === 'pending').length;
    res.json({ success: true, data: { reports, total: reports.length, pending } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/reports — a signed-in user flags a listing for review.
// The reporter is taken from the verified token, never from the request body,
// so reports cannot be forged or spammed anonymously.
router.post('/reports', authMiddleware, (req, res) => {
  try {
    const { item_id, item_type, reason } = req.body;
    if (!item_id || !item_type) {
      return res.status(400).json({ success: false, error: 'item_id and item_type are required' });
    }
    const store = db.getStore();
    const report = {
      id: uuidv4(),
      item_id,
      item_type,
      reason: typeof reason === 'string' ? reason.slice(0, 500) : '',
      reported_by: req.user.id,
      status: 'pending',
      created_at: new Date().toISOString()
    };
    if (!store.reports) store.reports = [];
    store.reports.unshift(report);
    db.save();
    res.json({ success: true, data: report });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/reports/:id/status
router.put('/reports/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { status, action_note } = req.body;
    const store = db.getStore();
    const idx = (store.reports || []).findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Not found' });
    store.reports[idx].status = status;
    store.reports[idx].action_note = action_note || '';
    store.reports[idx].resolved_at = new Date().toISOString();
    db.save();
    res.json({ success: true, data: store.reports[idx] });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/reports/:id
router.delete('/reports/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.reports = (store.reports || []).filter(r => r.id !== req.params.id);
    db.save();
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== ANALYTICS =====

// GET /api/admin/analytics
router.get('/analytics', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const users = store.users || [];
    const months12 = last12Months();

    const growthMap = {};
    months12.forEach(m => { growthMap[m] = 0; });
    users.forEach(u => { const k = getMonthKey(u.created_at); if (growthMap[k] !== undefined) growthMap[k]++; });

    const revMap = {};
    months12.forEach(m => { revMap[m] = 0; });
    users.filter(u => u.subscription?.plan === 'premium').forEach(u => {
      const k = getMonthKey(u.subscription?.upgraded_at || u.created_at);
      if (revMap[k] !== undefined) revMap[k] += u.subscription?.billing_cycle === 'yearly' ? 130000 : 5000;
    });

    const uniMap = {};
    users.forEach(u => { if (u.university) { uniMap[u.university] = (uniMap[u.university] || 0) + 1; } });
    const topUniversities = Object.entries(uniMap).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count }));

    const premium = users.filter(u => u.subscription?.plan === 'premium');
    const momoCount = premium.filter(u => u.subscription?.payment_method === 'momo' || !u.subscription?.payment_method).length;
    const cardCount = premium.filter(u => u.subscription?.payment_method === 'card').length;
    const monthlyCount = premium.filter(u => u.subscription?.billing_cycle !== 'yearly').length;
    const yearlyCount = premium.filter(u => u.subscription?.billing_cycle === 'yearly').length;

    res.json({
      success: true, data: {
        userGrowth: months12.map(m => ({ month: m, count: growthMap[m] })),
        revenueGrowth: months12.map(m => ({ month: m, amount: revMap[m] })),
        contentByType: {
          housing: (store.houses || []).length,
          products: (store.products || []).length,
          communities: (store.communities || []).length,
          opportunities: (store.opportunities || []).length
        },
        topUniversities,
        subscriptionSplit: { free: users.length - premium.length, premium: premium.length },
        paymentMethodSplit: { momo: momoCount, card: cardCount },
        planSplit: { monthly: monthlyCount, yearly: yearlyCount }
      }
    });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== NOTIFICATIONS =====

// GET /api/admin/notifications
router.get('/notifications', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const notifs = (store.admin_notifications || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const unread = notifs.filter(n => !n.read).length;
    res.json({ success: true, data: { notifications: notifs, unread } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/notifications
router.post('/notifications', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { title, message, type = 'info', target = 'all' } = req.body;
    if (!title || !message) return res.status(400).json({ success: false, error: 'Title and message are required' });
    const store = db.getStore();
    if (!store.admin_notifications) store.admin_notifications = [];
    if (!store.announcements) store.announcements = [];

    const now = new Date().toISOString();
    const notifId = uuidv4();

    // 1. Admin record
    const notif = { id: notifId, title, message, type, target, read: false, created_at: now };
    store.admin_notifications.unshift(notif);

    // 2. Broadcast to all students so they get notified in Header & Home feed
    const studentAnnouncement = {
      id: notifId,
      title,
      content: message,
      target,
      priority: type === 'error' || type === 'warning' ? 'high' : 'normal',
      type: 'general',
      status: 'published',
      published_at: now,
      created_at: now
    };
    store.announcements.unshift(studentAnnouncement);

    db.save();
    logAudit(req.user.id, 'CREATE', 'notifications', `Admin broadcast notification: ${title} (${target})`);
    res.json({ success: true, data: notif });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/notifications/:id/read
router.put('/notifications/:id/read', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.admin_notifications || []).findIndex(n => n.id === req.params.id);
    if (idx !== -1) { store.admin_notifications[idx].read = true; db.save(); }
    res.json({ success: true, data: { message: 'Marked as read' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/notifications/read-all
router.put('/notifications/read-all', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    (store.admin_notifications || []).forEach(n => { n.read = true; });
    db.save();
    res.json({ success: true, data: { message: 'All marked as read' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/notifications/:id
router.delete('/notifications/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.admin_notifications = (store.admin_notifications || []).filter(n => n.id !== req.params.id);
    db.save();
    res.json({ success: true, data: { message: 'Deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== AUDIT LOGS =====

// GET /api/admin/audit-logs
router.get('/audit-logs', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { action, admin_id } = req.query;
    let logs = (store.audit_logs || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 200);
    if (action) logs = logs.filter(l => l.action?.toLowerCase().includes(action.toLowerCase()));
    if (admin_id) logs = logs.filter(l => l.admin_id === admin_id);
    res.json({ success: true, data: logs });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== PLATFORM SETTINGS =====

// GET /api/admin/settings
router.get('/settings', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    res.json({ success: true, data: store.platform_settings || {} });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/settings
router.put('/settings', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.platform_settings = { ...store.platform_settings, ...req.body };
    db.save();
    logAudit(req.user.id, 'UPDATE', 'settings', 'Updated platform settings');
    res.json({ success: true, data: store.platform_settings });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== SECURITY & PERMISSIONS =====

// GET /api/admin/admins
router.get('/admins', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    res.json({ success: true, data: (store.admins || []).map(stripPassword) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/admins
router.post('/admins', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { name, email, password, role = 'moderator' } = req.body;
    const store = db.getStore();
    if (!name || !email) return res.status(400).json({ success: false, error: 'Name and email are required' });
    if (!isValidEmail(email)) return res.status(400).json({ success: false, error: 'Please enter a valid email address' });
    const pwError = validatePassword(password);
    if (pwError) return res.status(400).json({ success: false, error: pwError });
    if ((store.admins || []).find(a => a.email && a.email.toLowerCase() === String(email).toLowerCase())) {
      return res.status(400).json({ success: false, error: 'Admin email already exists' });
    }
    const newAdmin = { id: uuidv4(), name, email: String(email).trim().toLowerCase(), password: bcrypt.hashSync(password, 10), role, created_at: new Date().toISOString(), last_login: null };
    if (!store.admins) store.admins = [];
    store.admins.push(newAdmin);
    db.save();
    logAudit(req.user.id, 'CREATE', 'admin', `Created admin ${email} with role ${role}`);
    res.json({ success: true, data: stripPassword(newAdmin) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/admins/:id/role
router.put('/admins/:id/role', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.admins || []).findIndex(a => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Admin not found' });
    store.admins[idx].role = req.body.role;
    db.save();
    res.json({ success: true, data: stripPassword(store.admins[idx]) });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/admins/:id/password
router.put('/admins/:id/password', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.admins || []).findIndex(a => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Admin not found' });
    if (req.admin.role !== 'super_admin' && store.admins[idx].id !== req.admin.id) {
      return res.status(403).json({ success: false, error: 'Only super admins can change another administrator password.' });
    }
    const pwError = validatePassword(req.body?.password);
    if (pwError) return res.status(400).json({ success: false, error: pwError });
    store.admins[idx].password = bcrypt.hashSync(req.body.password, 10);
    db.save();
    logAudit(req.user.id, 'UPDATE', 'admin', `Updated password for admin ${store.admins[idx].email}`);
    res.json({ success: true, data: { message: 'Admin password updated' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/admins/:id
router.delete('/admins/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const superAdmins = (store.admins || []).filter(a => a.role === 'super_admin');
    const target = (store.admins || []).find(a => a.id === req.params.id);
    if (target?.role === 'super_admin' && superAdmins.length <= 1) {
      return res.status(400).json({ success: false, error: 'Cannot delete the last super admin' });
    }
    store.admins = (store.admins || []).filter(a => a.id !== req.params.id);
    db.save();
    res.json({ success: true, data: { message: 'Admin deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== EVENTS MANAGEMENT =====

// GET /api/admin/events
router.get('/events', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { search, status } = req.query;
    let events = store.events || [];
    if (search) {
      const q = search.toLowerCase();
      events = events.filter(e => e.title?.toLowerCase().includes(q) || e.location?.toLowerCase().includes(q));
    }
    if (status && status !== 'all') {
      events = events.filter(e => e.status === status);
    }
    res.json({ success: true, data: { events, total: events.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/events
router.post('/events', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { title, description, category, date, time, location, organizer, capacity, status = 'published' } = req.body;
    if (!title || !date) return res.status(400).json({ success: false, error: 'Title and date required' });
    const store = db.getStore();
    if (!store.events) store.events = [];
    const newEvent = {
      id: uuidv4(),
      title,
      description: description || '',
      category: category || 'General',
      date,
      time: time || '10:00 AM',
      location: location || 'Kigali',
      organizer: organizer || 'Student Hub Rwanda',
      capacity: Number(capacity) || 100,
      registered_count: 0,
      registrations: [],
      status,
      created_at: new Date().toISOString()
    };
    store.events.unshift(newEvent);
    db.save();
    logAudit(req.user.id, 'CREATE', 'events', `Created event ${title}`);
    res.json({ success: true, data: newEvent });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/events/:id/status
router.put('/events/:id/status', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = (store.events || []).findIndex(e => e.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Event not found' });
    store.events[idx].status = req.body.status;
    db.save();
    res.json({ success: true, data: store.events[idx] });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/events/:id
router.delete('/events/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.events = (store.events || []).filter(e => e.id !== req.params.id);
    db.save();
    logAudit(req.user.id, 'DELETE', 'events', `Deleted event ${req.params.id}`);
    res.json({ success: true, data: { message: 'Event deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== ANNOUNCEMENTS MANAGEMENT =====

// GET /api/admin/announcements
router.get('/announcements', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const announcements = store.announcements || [];
    res.json({ success: true, data: { announcements, total: announcements.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/announcements
router.post('/announcements', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { title, content, target = 'all', priority = 'normal', type = 'general' } = req.body;
    if (!title || !content) return res.status(400).json({ success: false, error: 'Title and content required' });
    const store = db.getStore();
    if (!store.announcements) store.announcements = [];
    const newAnn = {
      id: uuidv4(),
      title,
      content,
      target,
      priority,
      type,
      status: 'published',
      published_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    };
    store.announcements.unshift(newAnn);
    db.save();
    logAudit(req.user.id, 'CREATE', 'announcements', `Created announcement ${title}`);
    res.json({ success: true, data: newAnn });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/announcements/:id
router.delete('/announcements/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    store.announcements = (store.announcements || []).filter(a => a.id !== req.params.id);
    db.save();
    logAudit(req.user.id, 'DELETE', 'announcements', `Deleted announcement ${req.params.id}`);
    res.json({ success: true, data: { message: 'Announcement deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== OVERVIEW TASKS (derived from real data) =====

// GET /api/admin/overview-tasks
router.get('/overview-tasks', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const reports = store.reports || [];
    const payments = store.payments || [];
    const houses = store.houses || [];
    const opportunities = store.opportunities || [];
    const users = store.users || [];
    const communities = store.communities || [];

    const pendingReports = reports.filter(r => r.status === 'pending').length;
    const pendingPayments = payments.filter(p => p.status === 'pending' || p.status === 'pending_manual' || p.status === 'processing').length;
    const pendingHousing = houses.filter(h => h.status === 'pending').length;
    const pendingOpportunities = opportunities.filter(o => o.status === 'pending').length;
    const pendingVerifications = (store.verification_requests || []).filter(r => r.status === 'pending').length;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const newUsersThisWeek = users.filter(u => new Date(u.created_at).getTime() >= weekAgo).length;

    const verifiedUsers = users.filter(u => u.verification?.status === 'verified').length;
    const verificationRate = users.length ? Math.round((verifiedUsers / users.length) * 100) : 0;

    const tasks = [
      { id: 'reports', label: 'Flagged items awaiting review', count: pendingReports, tone: 'red', link: '/admin/reports' },
      { id: 'payments', label: 'Payments awaiting confirmation', count: pendingPayments, tone: 'amber', link: '/admin/payments' },
      { id: 'housing', label: 'Housing listings pending approval', count: pendingHousing, tone: 'blue', link: '/admin/housing' },
      { id: 'opportunities', label: 'Opportunities pending review', count: pendingOpportunities, tone: 'purple', link: '/admin/opportunities' },
      { id: 'verifications', label: 'Verification requests to review', count: pendingVerifications, tone: 'blue', link: '/admin/verifications' },
      { id: 'community', label: 'Communities to moderate', count: communities.length, tone: 'cyan', link: '/admin/communities' },
    ].filter(t => t.count > 0);

    res.json({
      success: true,
      data: { tasks, pendingReports, pendingPayments, pendingHousing, pendingOpportunities, pendingVerifications, newUsersThisWeek, verificationRate, totalUsers: users.length },
    });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== VERIFICATIONS =====

// GET /api/admin/verification-requests?status=pending&search=
router.get('/verification-requests', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { status = 'all', search = '' } = req.query;
    const all = store.verification_requests || [];

    let list = [...all];
    if (status !== 'all') list = list.filter(r => r.status === status);
    if (search) {
      const q = String(search).toLowerCase();
      list = list.filter(r =>
        (r.user_name || '').toLowerCase().includes(q) ||
        (r.user_email || '').toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));

    res.json({
      success: true,
      data: {
        requests: list,
        total: list.length,
        counts: {
          pending: all.filter(r => r.status === 'pending').length,
          approved: all.filter(r => r.status === 'approved').length,
          rejected: all.filter(r => r.status === 'rejected').length,
        },
      },
    });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/verification-requests/:id  { action: 'approve' | 'reject', reason }
router.put('/verification-requests/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { action, reason } = req.body || {};
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, error: "Action must be 'approve' or 'reject'." });
    }

    const list = store.verification_requests || [];
    const idx = list.findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Request not found' });

    const request = list[idx];
    if (request.status !== 'pending') {
      return res.status(400).json({ success: false, error: 'This request has already been reviewed.' });
    }

    const now = new Date().toISOString();
    const userIdx = store.users.findIndex(u => u.id === request.user_id);

    if (action === 'approve') {
      request.status = 'approved';
      request.reviewed_at = now;
      request.reviewed_by = req.user.id;
      request.rejection_reason = '';
      if (userIdx !== -1) {
        store.users[userIdx].verification = {
          type: request.type,
          status: 'verified',
          verified_at: now,
          verified_by: req.user.id,
          document_count: (request.documents || []).length,
        };
      }
    } else {
      request.status = 'rejected';
      request.reviewed_at = now;
      request.reviewed_by = req.user.id;
      request.rejection_reason = reason || 'The submitted documents could not be verified.';
    }

    list[idx] = request;
    db.save();
    res.json({ success: true, data: request });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== ORGANIZATIONS (derived from opportunities) =====

// GET /api/admin/organizations
router.get('/organizations', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const opps = store.opportunities || [];
    const apps = store.applications || [];
    const verifiedList = store.platform_settings?.verifiedOrganizations || [];
    const map = {};
    opps.forEach((o) => {
      const name = o.company || 'Unknown';
      if (!map[name]) map[name] = { name, opportunities: 0, applications: 0, types: new Set(), latest: o.created_at };
      map[name].opportunities += 1;
      map[name].applications += apps.filter(a => a.opportunity_id === o.id).length;
      if (o.type) map[name].types.add(o.type);
      if (o.created_at && o.created_at > (map[name].latest || '')) map[name].latest = o.created_at;
    });
    const organizations = Object.values(map).map(org => ({
      name: org.name,
      opportunities: org.opportunities,
      applications: org.applications,
      types: Array.from(org.types),
      latest: org.latest,
      verified: verifiedList.map(v => String(v).toLowerCase()).includes(org.name.toLowerCase()),
    })).sort((a, b) => b.opportunities - a.opportunities);
    res.json({ success: true, data: { organizations, total: organizations.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// PUT /api/admin/organizations/verify
router.put('/organizations/verify', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { name, verified } = req.body;
    if (!name) return res.status(400).json({ success: false, error: 'Organization name required' });
    const store = db.getStore();
    if (!store.platform_settings) store.platform_settings = {};
    let list = store.platform_settings.verifiedOrganizations || [];
    const matches = (x) => String(x).toLowerCase() === String(name).toLowerCase();
    if (verified) {
      if (!list.some(matches)) list = [...list, name];
    } else {
      list = list.filter(x => !matches(x));
    }
    store.platform_settings.verifiedOrganizations = list;
    db.save();
    logAudit(req.user.id, verified ? 'VERIFY' : 'UNVERIFY', 'organizations', `${name}`);
    res.json({ success: true, data: { name, verified: Boolean(verified) } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== MARKETPLACE CATEGORIES (derived + managed) =====

// GET /api/admin/categories
router.get('/categories', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const products = store.products || [];
    const counts = {};
    products.forEach(p => { if (p.category) counts[p.category] = (counts[p.category] || 0) + 1; });
    const extra = store.platform_settings?.marketplaceCategories || [];
    const names = Array.from(new Set([...Object.keys(counts), ...extra]));
    const categories = names.map(name => ({ name, listings: counts[name] || 0 })).sort((a, b) => b.listings - a.listings);
    res.json({ success: true, data: { categories, total: categories.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/categories
router.post('/categories', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !String(name).trim()) return res.status(400).json({ success: false, error: 'Category name required' });
    const store = db.getStore();
    if (!store.platform_settings) store.platform_settings = {};
    const list = store.platform_settings.marketplaceCategories || [];
    if (list.some(c => String(c).toLowerCase() === String(name).trim().toLowerCase())) {
      return res.status(400).json({ success: false, error: 'Category already exists' });
    }
    store.platform_settings.marketplaceCategories = [...list, String(name).trim()];
    db.save();
    logAudit(req.user.id, 'CREATE', 'categories', `Created category ${name}`);
    res.json({ success: true, data: { name: String(name).trim(), listings: 0 } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/categories/:name
router.delete('/categories/:name', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const name = decodeURIComponent(req.params.name);
    const inUse = (store.products || []).some(p => p.category && p.category.toLowerCase() === name.toLowerCase());
    if (inUse) return res.status(400).json({ success: false, error: 'Cannot delete a category that still has listings' });
    if (!store.platform_settings) store.platform_settings = {};
    store.platform_settings.marketplaceCategories = (store.platform_settings.marketplaceCategories || [])
      .filter(c => String(c).toLowerCase() !== name.toLowerCase());
    db.save();
    logAudit(req.user.id, 'DELETE', 'categories', `Deleted category ${name}`);
    res.json({ success: true, data: { message: 'Category deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ===== BUDGETING (derived from real budgets + expenses) =====

// GET /api/admin/budgeting
router.get('/budgeting', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const expenses = store.expenses || [];
    const budgets = store.budgets || [];
    const configured = (store.platform_settings?.budgetCategories || []).map(c =>
      (typeof c === 'string' ? { name: c, icon: '🏷️' } : c));

    const map = {};
    configured.forEach(c => {
      map[String(c.name).toLowerCase()] = { name: c.name, icon: c.icon || '🏷️', count: 0, totalAmount: 0 };
    });
    expenses.forEach(e => {
      const name = e.category || 'Other';
      const key = String(name).toLowerCase();
      if (!map[key]) map[key] = { name, icon: '🏷️', count: 0, totalAmount: 0 };
      map[key].count += 1;
      map[key].totalAmount += Number(e.amount) || 0;
    });

    const categories = Object.values(map)
      .map(c => ({ id: c.name, ...c }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    const totalTrackedExpense = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const distinctUsers = new Set(expenses.map(e => e.user_id)).size;
    const avgStudentExpense = distinctUsers ? Math.round(totalTrackedExpense / distinctUsers) : 0;
    const activeBudgeters = new Set([
      ...budgets.map(b => b.user_id),
      ...expenses.map(e => e.user_id)
    ]).size;

    res.json({
      success: true,
      data: {
        categories,
        totalTrackedExpense,
        avgStudentExpense,
        activeBudgeters,
        totalExpenses: expenses.length,
        currency: store.platform_settings?.currency || 'RWF'
      }
    });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/admin/budgeting/categories
router.post('/budgeting/categories', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const { name, icon } = req.body;
    if (!name || !String(name).trim()) return res.status(400).json({ success: false, error: 'Category name required' });
    const store = db.getStore();
    if (!store.platform_settings) store.platform_settings = {};
    const list = store.platform_settings.budgetCategories || [];
    if (list.some(c => String(typeof c === 'string' ? c : c.name).toLowerCase() === String(name).trim().toLowerCase())) {
      return res.status(400).json({ success: false, error: 'Category already exists' });
    }
    store.platform_settings.budgetCategories = [...list, { name: String(name).trim(), icon: icon || '🏷️' }];
    db.save();
    logAudit(req.user.id, 'CREATE', 'budgeting', `Created budget category ${name}`);
    res.json({ success: true, data: { name: String(name).trim(), icon: icon || '🏷️' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// DELETE /api/admin/budgeting/categories/:name
router.delete('/budgeting/categories/:name', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const name = decodeURIComponent(req.params.name);
    const inUse = (store.expenses || []).some(e => e.category && String(e.category).toLowerCase() === name.toLowerCase());
    if (inUse) return res.status(400).json({ success: false, error: 'Cannot delete a category that is used by existing expenses' });
    if (!store.platform_settings) store.platform_settings = {};
    store.platform_settings.budgetCategories = (store.platform_settings.budgetCategories || [])
      .filter(c => String(typeof c === 'string' ? c : c.name).toLowerCase() !== name.toLowerCase());
    db.save();
    logAudit(req.user.id, 'DELETE', 'budgeting', `Deleted budget category ${name}`);
    res.json({ success: true, data: { message: 'Category deleted' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

module.exports = router;
