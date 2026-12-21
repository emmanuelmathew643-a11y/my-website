require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { initDatabase } = require('./database/init');
const { securityHeaders, createRateLimiter } = require('./middleware/security');

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize database
initDatabase();

// Do not advertise the framework
app.disable('x-powered-by');

// Middleware
app.use(securityHeaders);

// CORS: allow configured origins, localhost, and private LAN/mobile testing origins.
const explicitOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:5000',
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean) : []),
]);

function isLanOrLocalOrigin(origin) {
  try {
    const { hostname } = new URL(origin);
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') return true;
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
    if (hostname.endsWith('.local')) return true;
    return false;
  } catch {
    return false;
  }
}

app.use(cors({
  origin(origin, callback) {
    // Allow non-browser requests (same-origin, curl, mobile webviews without Origin header)
    if (!origin) return callback(null, true);
    if (explicitOrigins.has(origin) || isLanOrLocalOrigin(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));

// Premium payments are handled in routes/payments.js using the manual MoMo
// screenshot flow: students send money, upload proof, and admins approve it.
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Broad abuse protection across the API (login has its own stricter lockout)
app.use('/api', createRateLimiter({ windowMs: 60 * 1000, max: 300, message: 'Too many requests. Please slow down.' }));

// Uploads live alongside the database so both sit on the same persistent disk.
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : __dirname;
const uploadsDir = path.join(dataDir, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/housing', require('./routes/housing'));
app.use('/api/marketplace', require('./routes/marketplace'));
app.use('/api/budget', require('./routes/budgeting'));
app.use('/api/community', require('./routes/community'));
app.use('/api/opportunities', require('./routes/opportunities'));
app.use('/api/events', require('./routes/events'));
app.use('/api/favorites', require('./routes/favorites'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/services', require('./routes/services'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/verification', require('./routes/verification'));
app.use('/api/referrals', require('./routes/referrals'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'OK', timestamp: new Date().toISOString() } });
});

// Serve the built frontend in production (single-service deployment).
const distDir = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  // SPA fallback: any non-API route returns index.html
  app.get(/^\/(?!api|uploads).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Student Hub Rwanda API server running on http://localhost:${PORT}`);
});
