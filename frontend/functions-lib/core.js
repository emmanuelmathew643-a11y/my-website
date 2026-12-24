// Core Cloudflare Workers utilities for Student Hub Rwanda Pages Functions:
// D1 JSON-state persistence, D1/R2 hybrid media storage, Web Crypto JWT/PBKDF2,
// initial Rwanda data seeding, and referral reward evaluation.

export const COLLECTIONS = [
  'users', 'houses', 'products', 'opportunities', 'applications', 'events',
  'favorites', 'budgets', 'expenses', 'settings', 'communities',
  'community_members', 'community_join_requests', 'community_calls', 'messages',
  'payments', 'reports', 'admins', 'audit_logs', 'admin_notifications',
  'announcements', 'services', 'verification_requests', 'referrals',
  'momo_transactions',
];

export const DEFAULT_MARKETPLACE_CATEGORIES = [
  'Electronics', 'Books', 'Furniture', 'Clothing', 'Stationery', 'Appliances', 'Other',
];

export const DEFAULT_PLATFORM_SETTINGS = {
  siteName: 'Student Hub Rwanda',
  platform_name: 'Student Hub Rwanda',
  support_email: '',
  support_phone: '',
  maintenance_mode: false,
  maintenanceMode: false,
  allow_registrations: true,
  allowRegistrations: true,
  maxListingsPerUser: 10,
  auto_approve_listings: false,
  premiumMonthlyPrice: 5000,
  monthly_price: 5000,
  premiumYearlyPrice: 50000,
  yearly_price: 50000,
  currency: 'RWF',
  momo_number: '',
  momoNumber: '',
  announcement: '',
  show_announcement: false,
  marketplaceCategories: [],
  budgetCategories: [],
  verifiedOrganizations: [],
};

const REAL_OPPORTUNITIES = [
  {
    title: 'Mastercard Foundation Scholars Program - Undergraduate',
    company: 'University of Rwanda',
    description: 'Fully funded undergraduate scholarship for high-achieving African students at the University of Rwanda covering tuition, accommodation, meals, stipend, and leadership development.',
    type: 'Scholarship',
    location: 'University of Rwanda campuses',
    remote_possible: 0,
    deadline: '2026-10-12',
    requirements: 'Strong academic performance, leadership, community engagement, and admission to UR.',
    salary: 'Fully funded (tuition + stipend + accommodation)',
    contact_email: '',
    external_url: 'https://www.mcfsp.ur.ac.rw/',
  },
  {
    title: "Mastercard Foundation Scholars Program - Postgraduate (Master's)",
    company: 'University of Rwanda',
    description: "Fully funded Master's scholarship at the University of Rwanda for young African leaders.",
    type: 'Scholarship',
    location: 'University of Rwanda campuses',
    remote_possible: 0,
    deadline: '2026-08-22',
    requirements: "Bachelor's degree with strong academic record and UR Master's admission.",
    salary: 'Fully funded (tuition + stipend + accommodation)',
    contact_email: '',
    external_url: 'https://www.mcfsp.ur.ac.rw/',
  },
  {
    title: 'AmaliTech Apprenticeship Programme',
    company: 'AmaliTech',
    description: 'Paid, hands-on software and data engineering apprenticeship in Kigali with pathway to employment.',
    type: 'Internship',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: 'Graduates or final-year students in CS, IT, or Software Engineering.',
    salary: 'Paid apprenticeship (stipend)',
    contact_email: 'theogene.muhire@amalitech.com',
    external_url: 'https://www.amalitech.com/training/rwanda-training/apprenticeship-programme',
  },
  {
    title: 'Bank of Kigali - Graduate Trainee & Early-Career Roles',
    company: 'Bank of Kigali',
    description: 'Trainee and entry-level roles across banking, operations, technology, and digital financial services.',
    type: 'Full-time',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: "Bachelor's degree in finance, business, IT, economics, or related field.",
    salary: 'Competitive salary + benefits',
    contact_email: 'recruitment@bk.rw',
    external_url: 'https://bk.rw/support-and-updates/careers',
  },
  {
    title: 'Irembo - Software Engineer & Early-Career Roles',
    company: 'Irembo',
    description: 'Build digital government and payment products serving millions of Rwandans from Kigali.',
    type: 'Full-time',
    location: 'Nyarutarama, Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: 'Strong software development skills or relevant product/business experience.',
    salary: 'Competitive',
    contact_email: '',
    external_url: 'https://job-boards.greenhouse.io/iremboltd',
  },
  {
    title: 'One Acre Fund - Junior ITSM Technician Intern',
    company: 'One Acre Fund',
    description: 'Support IT service desk, troubleshooting, and ITSM processes in Kigali.',
    type: 'Internship',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '2027-01-20',
    requirements: 'Foundational IT knowledge and troubleshooting skills.',
    salary: 'Monthly stipend provided',
    contact_email: '',
    external_url: 'https://oneacrefund.org/careers',
  },
];

export const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const jsonHeaders = {
  'content-type': 'application/json; charset=utf-8',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cache-control': 'no-store',
};

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: jsonHeaders });
}

export function id() {
  return crypto.randomUUID();
}

export async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number';
  }
  return null;
}

export function emptyState() {
  const state = Object.fromEntries(COLLECTIONS.map((name) => [name, []]));
  state.platform_settings = { ...DEFAULT_PLATFORM_SETTINGS };
  return state;
}

function normalizeState(raw) {
  const state = raw && typeof raw === 'object' ? raw : emptyState();
  for (const name of COLLECTIONS) {
    if (!Array.isArray(state[name])) state[name] = [];
  }
  state.platform_settings = { ...DEFAULT_PLATFORM_SETTINGS, ...(state.platform_settings || {}) };
  if (state.platform_settings.premiumYearlyPrice === 100 && !state.platform_settings.yearly_price) {
    state.platform_settings.premiumYearlyPrice = 50000;
  }
  return state;
}

export async function loadState(env) {
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)'
  ).run();

  const row = await env.DB.prepare('SELECT payload FROM app_state WHERE id = 1').first();
  let state;
  let dirty = false;

  if (row?.payload) {
    try {
      state = normalizeState(JSON.parse(row.payload));
    } catch {
      state = emptyState();
      dirty = true;
    }
  } else {
    state = emptyState();
    dirty = true;
  }

  // Ensure initial admin exists
  if (!state.admins.length) {
    const adminEmail = String(env.INITIAL_ADMIN_EMAIL || 'admin@studenthub.rw').trim().toLowerCase();
    const adminPass = String(env.INITIAL_ADMIN_PASSWORD || 'Admin@2024');
    state.admins.push({
      id: id(),
      name: 'Super Admin',
      email: adminEmail,
      password: await passwordHash(adminPass),
      role: 'super_admin',
      created_at: new Date().toISOString(),
      last_login: null,
    });
    dirty = true;
  }

  // Seed curated Rwanda opportunities once on fresh D1 store
  if (!state.opportunities.length && !state.platform_settings._opportunitiesSeeded) {
    const now = new Date().toISOString();
    state.opportunities = REAL_OPPORTUNITIES.map((opp) => ({
      id: id(),
      user_id: null,
      images: [],
      status: 'active',
      created_at: now,
      ...opp,
    }));
    state.platform_settings._opportunitiesSeeded = true;
    dirty = true;
  }

  if (assignMissingReferralCodes(state)) dirty = true;
  if (dirty) await saveState(env, state);
  return state;
}

export async function saveState(env, state) {
  await env.DB.prepare(
    'INSERT INTO app_state (id, payload, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at'
  )
    .bind(JSON.stringify(state), new Date().toISOString())
    .run();
}

export function b64url(input) {
  const bytes = input instanceof Uint8Array ? input : encoder.encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromB64url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

export async function signToken(env, payload, lifetimeSeconds = 604800) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET is not configured');
  }
  const now = Math.floor(Date.now() / 1000);
  const bodyPart = b64url(JSON.stringify({ ...payload, iat: now, exp: now + lifetimeSeconds }));
  const headPart = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const signingInput = `${headPart}.${bodyPart}`;
  return `${signingInput}.${b64url(await hmac(env.JWT_SECRET, signingInput))}`;
}

export async function verifyToken(env, token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3 || !env.JWT_SECRET) return null;
  const expected = b64url(await hmac(env.JWT_SECRET, `${parts[0]}.${parts[1]}`));
  if (expected.length !== parts[2].length) return null;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ parts[2].charCodeAt(i);
  }
  if (mismatch) return null;
  try {
    const payload = JSON.parse(decoder.decode(fromB64url(parts[1])));
    return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
  } catch {
    return null;
  }
}

export async function passwordHash(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 },
    material,
    256
  );
  return `pbkdf2$100000$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}

export async function passwordMatches(password, stored) {
  const [kind, iterations, encodedSalt, encodedHash] = String(stored || '').split('$');
  if (kind !== 'pbkdf2' || !iterations || !encodedSalt || !encodedHash) return false;
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64url(encodedSalt), iterations: Number(iterations) },
    material,
    256
  );
  return b64url(new Uint8Array(bits)) === encodedHash;
}

export function publicUser(user) {
  if (!user) return null;
  const { password, ...safe } = user;
  return { ...safe, hasPassword: Boolean(password) };
}

export function stripPassword(u) {
  if (!u) return u;
  const { password, ...rest } = u;
  return rest;
}

export async function resolveAuth(request, env, state) {
  const match = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i);
  const payload = match && (await verifyToken(env, match[1]));
  if (!payload || payload.purpose) return { user: null, admin: null, payload: null };

  const admin = payload.isAdmin
    ? (state.admins || []).find((a) => a.id === payload.id) || null
    : null;
  const user = (state.users || []).find((u) => u.id === payload.id) || null;
  return { user, admin, payload };
}

export function requireUser(user) {
  return user ? null : json({ success: false, error: 'Authentication required' }, 401);
}

export function requireAdmin(admin) {
  return admin ? null : json({ success: false, error: 'Admin access required' }, 403);
}

export function requirePremium(user) {
  const denied = requireUser(user);
  if (denied) return denied;
  if (user.subscription?.plan !== 'premium') {
    return json(
      { success: false, error: 'Premium membership required. Upgrade to Premium to add or delete listings.' },
      403
    );
  }
  return null;
}

export function logAudit(state, adminId, action, resource, details = '') {
  if (!Array.isArray(state.audit_logs)) state.audit_logs = [];
  state.audit_logs.unshift({
    id: id(),
    admin_id: adminId,
    action,
    resource,
    details,
    timestamp: new Date().toISOString(),
  });
  if (state.audit_logs.length > 500) state.audit_logs = state.audit_logs.slice(0, 500);
}

export function notifyAdmins(state, notification) {
  if (!Array.isArray(state.admin_notifications)) state.admin_notifications = [];
  state.admin_notifications.unshift({
    id: id(),
    read: false,
    created_at: new Date().toISOString(),
    ...notification,
  });
}

// ---------- Hybrid Media Storage (R2 primary, D1 blob fallback) ----------

function classifyKind(mimetype = '', filename = '') {
  const lowerMime = String(mimetype).toLowerCase();
  const lowerName = String(filename).toLowerCase();
  if (lowerMime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/.test(lowerName)) return 'image';
  if (lowerMime.startsWith('video/') || /\.(mp4|mov|webm|m4v|avi)$/.test(lowerName)) return 'video';
  if (lowerMime.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg)$/.test(lowerName)) return 'audio';
  return 'file';
}

const ALLOWED_EXT_RE = /\.(jpe?g|png|gif|webp|mp4|mov|webm|m4v|mp3|wav|m4a|aac|pdf|docx?|pptx?|xlsx?|txt|csv|zip)$/i;

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function ensureMediaTable(env) {
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS media_files (key TEXT PRIMARY KEY, content_type TEXT NOT NULL, filename TEXT NOT NULL, data_b64 TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL)'
  ).run();
}

export async function serveMedia(request, env, key) {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

  if (env.MEDIA) {
    const object = await env.MEDIA.get(key);
    if (object) {
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('x-content-type-options', 'nosniff');
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(object.body, { headers });
    }
  }

  await ensureMediaTable(env);
  const row = await env.DB.prepare('SELECT content_type, filename, data_b64 FROM media_files WHERE key = ?')
    .bind(key)
    .first();
  if (!row) return new Response('Not found', { status: 404 });

  const bytes = base64ToBytes(row.data_b64);
  return new Response(bytes, {
    headers: {
      'content-type': row.content_type || 'application/octet-stream',
      'content-disposition': `inline; filename="${String(row.filename || 'file').replace(/["\\]/g, '')}"`,
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=31536000, immutable',
    },
  });
}

export async function uploadMedia(request, env, actorId) {
  const form = await request.formData();
  const files = [...form.values()].filter((value) => value instanceof File);
  if (!files.length) return json({ success: false, error: 'No media files were uploaded' }, 400);

  const maxPerFile = env.MEDIA ? 25 * 1024 * 1024 : 1800 * 1024;
  if (files.length > 10) {
    return json({ success: false, error: 'You can upload up to 10 files at a time.' }, 400);
  }
  if (files.some((file) => file.size > maxPerFile)) {
    return json(
      {
        success: false,
        error: env.MEDIA
          ? 'Upload limit is 25MB per file.'
          : 'File too large (limit 1.8MB per file before R2 object storage is enabled).',
      },
      400
    );
  }

  const origin = new URL(request.url).origin;
  const result = [];

  for (const file of files) {
    const type = file.type || 'application/octet-stream';
    const okMime = /^(image|video|audio)\//.test(type) || type === 'application/pdf' || type.startsWith('text/');
    if (!okMime && !ALLOWED_EXT_RE.test(file.name || '')) continue;

    const extension = (file.name.match(/\.[a-z0-9]{1,10}$/i)?.[0] || '').toLowerCase();
    const key = `${actorId || 'upload'}/${Date.now()}-${id()}${extension}`;
    const safeName = (file.name || 'file').replace(/["\\]/g, '');

    if (env.MEDIA) {
      await env.MEDIA.put(key, file.stream(), {
        httpMetadata: {
          contentType: type,
          contentDisposition: `inline; filename="${safeName}"`,
        },
      });
    } else {
      await ensureMediaTable(env);
      const buf = new Uint8Array(await file.arrayBuffer());
      await env.DB.prepare(
        'INSERT INTO media_files (key, content_type, filename, data_b64, size, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
        .bind(key, type, safeName, bytesToBase64(buf), file.size, new Date().toISOString())
        .run();
    }

    const kind = classifyKind(type, file.name);
    result.push({
      url: `${origin}/api/media/${key}`,
      filename: key,
      name: file.name,
      originalName: file.name,
      mimetype: type,
      size: file.size,
      kind,
      isVideo: kind === 'video',
    });
  }

  if (!result.length) {
    return json({ success: false, error: 'Unsupported file type.' }, 400);
  }

  return json({
    success: true,
    data: {
      urls: result.map((file) => file.url),
      url: result[0].url,
      files: result,
    },
  });
}

// ---------- Password Reset (D1 + Resend Email API) ----------
const RESET_TTL_MS = 10 * 60 * 1000;
const RESET_COOLDOWN_MS = 60 * 1000;
const RESET_WINDOW_MS = 60 * 60 * 1000;
const RESET_MAX_REQUESTS = 5;
const RESET_MAX_ATTEMPTS = 5;

async function ensureResetTable(env) {
  await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS reset_codes (key TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, sent_at INTEGER NOT NULL, request_count INTEGER NOT NULL DEFAULT 1, window_start INTEGER NOT NULL)'
  ).run();
}

async function sha256Hex(value) {
  const buf = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateSixDigitCode() {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % 1000000).padStart(6, '0');
}

export async function issueResetCode(env, scope, email) {
  await ensureResetTable(env);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const key = `${scope}:${cleanEmail}`;
  const now = Date.now();
  const existing = await env.DB.prepare('SELECT * FROM reset_codes WHERE key = ?').bind(key).first();

  if (existing && now - existing.sent_at < RESET_COOLDOWN_MS) {
    return {
      ok: false,
      reason: 'cooldown',
      retryAfterSeconds: Math.ceil((RESET_COOLDOWN_MS - (now - existing.sent_at)) / 1000),
    };
  }

  let requestCount = 0;
  let windowStart = now;
  if (existing && now - existing.window_start < RESET_WINDOW_MS) {
    if (existing.request_count >= RESET_MAX_REQUESTS) {
      return {
        ok: false,
        reason: 'rate_limited',
        retryAfterSeconds: Math.ceil((RESET_WINDOW_MS - (now - existing.window_start)) / 1000),
      };
    }
    requestCount = existing.request_count;
    windowStart = existing.window_start;
  }

  const code = generateSixDigitCode();
  const codeHash = await sha256Hex(`${key}:${code}`);

  await env.DB.prepare(
    'INSERT INTO reset_codes (key, code_hash, expires_at, attempts, sent_at, request_count, window_start) VALUES (?, ?, ?, 0, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = excluded.sent_at, request_count = excluded.request_count, window_start = excluded.window_start'
  )
    .bind(key, codeHash, now + RESET_TTL_MS, now, requestCount + 1, windowStart)
    .run();

  return { ok: true, code, expiresInMinutes: RESET_TTL_MS / 60000 };
}

export async function verifyResetCode(env, scope, email, code) {
  await ensureResetTable(env);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const key = `${scope}:${cleanEmail}`;
  const rec = await env.DB.prepare('SELECT * FROM reset_codes WHERE key = ?').bind(key).first();
  const now = Date.now();

  if (!rec || rec.expires_at <= now) {
    await env.DB.prepare('DELETE FROM reset_codes WHERE key = ?').bind(key).run();
    return { ok: false, reason: 'invalid' };
  }

  if (rec.attempts >= RESET_MAX_ATTEMPTS) {
    await env.DB.prepare('DELETE FROM reset_codes WHERE key = ?').bind(key).run();
    return { ok: false, reason: 'too_many_attempts' };
  }

  const candidateHash = await sha256Hex(`${key}:${String(code || '').trim()}`);
  if (candidateHash !== rec.code_hash) {
    const nextAttempts = rec.attempts + 1;
    if (nextAttempts >= RESET_MAX_ATTEMPTS) {
      await env.DB.prepare('DELETE FROM reset_codes WHERE key = ?').bind(key).run();
      return { ok: false, reason: 'too_many_attempts' };
    }
    await env.DB.prepare('UPDATE reset_codes SET attempts = ? WHERE key = ?').bind(nextAttempts, key).run();
    return { ok: false, reason: 'invalid', attemptsLeft: RESET_MAX_ATTEMPTS - nextAttempts };
  }

  return { ok: true };
}

export async function clearResetCode(env, scope, email) {
  await ensureResetTable(env);
  const key = `${scope}:${String(email || '').trim().toLowerCase()}`;
  await env.DB.prepare('DELETE FROM reset_codes WHERE key = ?').bind(key).run();
}

export async function sendResetCodeViaResend(env, toEmail, code, expiresInMinutes = 10) {
  const apiKey = String(env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    return { delivered: false, reason: 'not_configured' };
  }
  const from = String(env.RESEND_FROM || 'Student Hub Rwanda <onboarding@resend.dev>').trim();
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px">
      <h2 style="margin:0 0 12px;color:#0f172a">Student Hub Rwanda</h2>
      <p style="margin:0 0 16px;color:#475569;font-size:14px">Use this verification code to reset your password. It expires in ${expiresInMinutes} minutes.</p>
      <div style="font-size:28px;font-weight:800;letter-spacing:6px;text-align:center;padding:16px;background:#f8fafc;border-radius:12px;color:#2563eb">${code}</div>
      <p style="margin:16px 0 0;color:#94a3b8;font-size:12px">If you did not request this password reset, you can safely ignore this email.</p>
    </div>
  `;

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject: 'Your Student Hub Rwanda password reset code',
        text: `Your Student Hub Rwanda password reset code is: ${code}\n\nThis code expires in ${expiresInMinutes} minutes.`,
        html,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return { delivered: false, reason: `provider_error:${resp.status}`, error: errText };
    }
    return { delivered: true };
  } catch (err) {
    return { delivered: false, reason: 'network_error', error: err?.message };
  }
}

// ---------- Referrals Engine ----------

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const QUALIFY_DAYS = 1;
export const REWARD_DAYS = 3;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const FREE_SUB_REFERRALS = 1;
export const PREMIUM_SUB_REFERRALS = 2;
export const PREMIUM_REFERRAL_TARGET = 6;
export const PREMIUM_BONUS_RWF = 1000;

export function isPremiumUser(user) {
  return user?.subscription?.plan === 'premium';
}

export function generateReferralCode(usedCodes = new Set()) {
  let code;
  do {
    code = 'SHR';
    for (let i = 0; i < 5; i += 1) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
  } while (usedCodes.has(code));
  usedCodes.add(code);
  return code;
}

export function assignMissingReferralCodes(state) {
  if (!Array.isArray(state.users)) return false;
  const used = new Set(state.users.map((u) => u.referral_code).filter(Boolean));
  let changed = false;
  state.users.forEach((user) => {
    if (!user.referral_code) {
      user.referral_code = generateReferralCode(used);
      changed = true;
    }
  });
  return changed;
}

export function linkReferral(state, user, rawCode) {
  if (!rawCode) return;
  const code = String(rawCode).trim().toUpperCase();
  if (!code) return;
  const referrer = (state.users || []).find((u) => u.referral_code === code && u.id !== user.id);
  if (!referrer) return;
  user.referred_by = referrer.id;
  if (!Array.isArray(state.referrals)) state.referrals = [];
  state.referrals.push({
    id: id(),
    referrer_id: referrer.id,
    referred_user_id: user.id,
    code,
    status: 'pending',
    created_at: new Date().toISOString(),
  });
}

export function evaluateReferral(ref, state) {
  const now = Date.now();
  const referred = (state.users || []).find((u) => u.id === ref.referred_user_id);
  const referrer = (state.users || []).find((u) => u.id === ref.referrer_id);
  if (!referred || !referrer) {
    return {
      isValid: false,
      accountCreated: false,
      usedOneDay: false,
      hasReferredAnother: false,
      subReferralsCount: 0,
      requiredSubReferrals: FREE_SUB_REFERRALS,
      premiumReferrer: false,
      activeHours: 0,
      hoursRemaining: 24,
      isQualified: false,
    };
  }
  const premiumReferrer = isPremiumUser(referrer);
  const requiredSubReferrals = premiumReferrer ? PREMIUM_SUB_REFERRALS : FREE_SUB_REFERRALS;
  const createdTime = new Date(referred.created_at).getTime();
  const activeMs = Math.max(0, now - createdTime);
  const activeHours = Math.floor(activeMs / (60 * 60 * 1000));
  const usedOneDay =
    activeMs >= QUALIFY_DAYS * DAY_MS ||
    Boolean(referred.simulated_1_day_active) ||
    Boolean(ref.simulated_1_day_active);
  const hoursRemaining = usedOneDay ? 0 : Math.max(0, 24 - activeHours);
  const subReferralsCount = (state.referrals || []).filter((r) => r.referrer_id === referred.id).length;
  const hasReferredAnother = subReferralsCount >= requiredSubReferrals;
  return {
    isValid: true,
    referrer,
    referred,
    accountCreated: true,
    usedOneDay,
    hasReferredAnother,
    subReferralsCount,
    requiredSubReferrals,
    premiumReferrer,
    activeHours,
    hoursRemaining,
    isQualified: usedOneDay && hasReferredAnother,
  };
}

export function processQualifiedReferrals(state) {
  if (!Array.isArray(state.referrals)) return [];
  const rewarded = [];
  const affectedReferrerIds = new Set();

  state.referrals.forEach((ref) => {
    if (ref.status !== 'pending') return;
    const evaluation = evaluateReferral(ref, state);
    if (!evaluation.isQualified) return;
    const nowIso = new Date().toISOString();
    ref.status = 'qualified';
    ref.rewarded_at = nowIso;
    ref.required_sub_referrals = evaluation.requiredSubReferrals;

    if (evaluation.premiumReferrer) {
      ref.reward_type = 'cash_milestone';
      ref.reward_days = 0;
    } else {
      ref.reward_type = 'premium_days';
      ref.reward_days = REWARD_DAYS;
      const base = Math.max(
        Date.now(),
        evaluation.referrer.subscription?.expires_at
          ? new Date(evaluation.referrer.subscription.expires_at).getTime()
          : 0
      );
      evaluation.referrer.subscription = {
        ...(evaluation.referrer.subscription || {}),
        plan: 'premium',
        status: 'active',
        payment_method: 'referral_reward',
        upgraded_at: evaluation.referrer.subscription?.upgraded_at || nowIso,
        expires_at: new Date(base + REWARD_DAYS * DAY_MS).toISOString(),
      };
    }
    affectedReferrerIds.add(evaluation.referrer.id);
    rewarded.push(ref);
  });

  affectedReferrerIds.forEach((referrerId) => {
    const referrer = (state.users || []).find((u) => u.id === referrerId);
    if (!referrer || !isPremiumUser(referrer) || referrer.premium_referral_bonus_paid) return;
    const qualifiedPremiumRefs = (state.referrals || []).filter(
      (r) => r.referrer_id === referrer.id && r.status === 'qualified' && r.reward_type === 'cash_milestone'
    ).length;
    if (qualifiedPremiumRefs >= PREMIUM_REFERRAL_TARGET) {
      referrer.wallet = {
        ...(referrer.wallet || {}),
        balance: Number(referrer.wallet?.balance || 0) + PREMIUM_BONUS_RWF,
        currency: 'RWF',
      };
      referrer.premium_referral_bonus_paid = true;
      referrer.premium_referral_bonus_paid_at = new Date().toISOString();
    }
  });

  return rewarded;
}

export function getPremiumBonusStatus(user, state) {
  const qualifiedPremiumRefs = (state.referrals || []).filter(
    (r) => r.referrer_id === user.id && r.status === 'qualified' && r.reward_type === 'cash_milestone'
  ).length;
  return {
    target: PREMIUM_REFERRAL_TARGET,
    completed: Math.min(qualifiedPremiumRefs, PREMIUM_REFERRAL_TARGET),
    total_qualified: qualifiedPremiumRefs,
    bonus_rwf: PREMIUM_BONUS_RWF,
    bonus_claimed: Boolean(user.premium_referral_bonus_paid),
    claimed_at: user.premium_referral_bonus_paid_at || null,
  };
}
