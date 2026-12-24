// Cloudflare Pages API for Student Hub Rwanda.
//
// This is intentionally dependency-free: Pages Functions run on the Workers
// runtime, not a Node/Express server. D1 stores application state and R2 keeps
// uploaded media outside the web bundle.

const COLLECTIONS = [
  'users', 'houses', 'products', 'opportunities', 'events', 'favorites',
  'budgets', 'expenses', 'settings', 'communities', 'payments', 'reports',
  'admins', 'announcements', 'services', 'verification_requests'
];

const encoder = new TextEncoder();
const jsonHeaders = {
  'content-type': 'application/json; charset=utf-8',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cache-control': 'no-store'
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: jsonHeaders });
}

function id() { return crypto.randomUUID(); }

function emptyState() {
  const state = Object.fromEntries(COLLECTIONS.map((name) => [name, []]));
  state.platform_settings = {
    siteName: 'Student Hub Rwanda', maintenanceMode: false,
    allowRegistrations: true, maxListingsPerUser: 10,
    premiumMonthlyPrice: 5000, premiumYearlyPrice: 50000, currency: 'RWF',
    auto_approve_listings: false
  };
  return state;
}

function normalizeState(raw) {
  const state = raw && typeof raw === 'object' ? raw : emptyState();
  for (const name of COLLECTIONS) if (!Array.isArray(state[name])) state[name] = [];
  state.platform_settings = { ...emptyState().platform_settings, ...(state.platform_settings || {}) };
  return state;
}

async function loadState(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL, updated_at TEXT NOT NULL)').run();
  const row = await env.DB.prepare('SELECT payload FROM app_state WHERE id = 1').first();
  if (row?.payload) {
    try { return normalizeState(JSON.parse(row.payload)); } catch { return emptyState(); }
  }
  const state = emptyState();
  await saveState(env, state);
  return state;
}

async function saveState(env, state) {
  await env.DB.prepare(
    'INSERT INTO app_state (id, payload, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at'
  ).bind(JSON.stringify(state), new Date().toISOString()).run();
}

function b64url(input) {
  const bytes = input instanceof Uint8Array ? input : encoder.encode(input);
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromB64url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

async function signToken(env, payload, lifetimeSeconds = 604800) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET is not configured');
  const now = Math.floor(Date.now() / 1000);
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + lifetimeSeconds }));
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const signingInput = `${head}.${body}`;
  return `${signingInput}.${b64url(await hmac(env.JWT_SECRET, signingInput))}`;
}

async function verifyToken(env, token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const expected = b64url(await hmac(env.JWT_SECRET || '', `${parts[0]}.${parts[1]}`));
  if (expected.length !== parts[2].length) return null;
  let mismatch = 0;
  for (let index = 0; index < expected.length; index++) mismatch |= expected.charCodeAt(index) ^ parts[2].charCodeAt(index);
  if (mismatch) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
    return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
  } catch { return null; }
}

async function passwordHash(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210000 }, material, 256);
  return `pbkdf2$210000$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}

async function passwordMatches(password, stored) {
  const [kind, iterations, encodedSalt, encodedHash] = String(stored || '').split('$');
  if (kind !== 'pbkdf2' || !iterations || !encodedSalt || !encodedHash) return false;
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64url(encodedSalt), iterations: Number(iterations) }, material, 256);
  return b64url(new Uint8Array(bits)) === encodedHash;
}

function publicUser(user) {
  const { password, ...safe } = user;
  return { ...safe, hasPassword: Boolean(password) };
}

async function currentUser(request, env, state) {
  const match = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i);
  const payload = match && await verifyToken(env, match[1]);
  if (!payload || payload.purpose) return null;
  return state.users.find((user) => user.id === payload.id) || null;
}

function requireUser(user) {
  return user ? null : json({ success: false, error: 'Authentication required' }, 401);
}

function requireAdmin(user, state) {
  if (!user || !(state.admins || []).some((admin) => admin.id === user.id)) return json({ success: false, error: 'Admin access required' }, 403);
  return null;
}

async function body(request) {
  try { return await request.json(); } catch { return {}; }
}

function listingCollection(path) {
  return ({ housing: 'houses', marketplace: 'products', opportunities: 'opportunities' })[path];
}

function listingResponse(item, state) {
  const owner = state.users.find((user) => user.id === item.user_id);
  return { ...item, owner_name: owner?.name || item.owner_name || '', owner_phone: owner?.phone || item.contact_phone || '' };
}

async function media(request, env, key) {
  if (!env.MEDIA) return json({ success: false, error: 'Media storage is not configured' }, 503);
  if (request.method === 'GET') {
    const object = await env.MEDIA.get(key);
    if (!object) return new Response('Not found', { status: 404 });
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('x-content-type-options', 'nosniff');
    return new Response(object.body, { headers });
  }
  return new Response('Method not allowed', { status: 405 });
}

async function upload(request, env, user) {
  const denied = requireUser(user);
  if (denied) return denied;
  if (!env.MEDIA) return json({ success: false, error: 'Media storage is not configured' }, 503);
  const form = await request.formData();
  const files = [...form.values()].filter((value) => value instanceof File);
  if (!files.length) return json({ success: false, error: 'No media files were uploaded' }, 400);
  if (files.length > 10 || files.some((file) => file.size > 25 * 1024 * 1024)) return json({ success: false, error: 'Upload limit is 10 files of up to 25MB each' }, 400);
  const result = [];
  for (const file of files) {
    const type = file.type || 'application/octet-stream';
    if (!/^(image|video|audio)\//.test(type) && !['application/pdf', 'text/plain'].includes(type)) continue;
    const extension = (file.name.match(/\.[a-z0-9]{1,10}$/i)?.[0] || '').toLowerCase();
    const key = `${user.id}/${Date.now()}-${id()}${extension}`;
    await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: type, contentDisposition: `inline; filename="${file.name.replace(/["\\]/g, '')}"` } });
    const url = new URL(request.url);
    result.push({ url: `${url.origin}/api/media/${key}`, filename: key, name: file.name, originalName: file.name, mimetype: type, size: file.size, kind: type.split('/')[0], isVideo: type.startsWith('video/') });
  }
  if (!result.length) return json({ success: false, error: 'Only image, video, audio, PDF, and text files are allowed' }, 400);
  return json({ success: true, data: { urls: result.map((file) => file.url), url: result[0].url, files: result } });
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { allow: 'GET, POST, PUT, DELETE, OPTIONS' } });
  if (!env.DB) return json({ success: false, error: 'Database binding is not configured' }, 503);

  const path = Array.isArray(params.path) ? params.path.join('/') : (params.path || '');
  if (path.startsWith('media/')) return media(request, env, decodeURIComponent(path.slice(6)));
  const state = await loadState(env);
  const user = await currentUser(request, env, state);
  const url = new URL(request.url);

  if (path === 'health') return json({ success: true, data: { status: 'OK', runtime: 'Cloudflare Pages Functions', timestamp: new Date().toISOString() } });
  if (path === 'upload' && request.method === 'POST') return upload(request, env, user);
  if (path === 'settings/public' && request.method === 'GET') return json({ success: true, data: state.platform_settings });

  if (path === 'auth/register' && request.method === 'POST') {
    if (state.platform_settings.allowRegistrations === false) return json({ success: false, error: 'New registrations are currently paused' }, 403);
    const input = await body(request); const email = String(input.email || '').trim().toLowerCase(); const password = String(input.password || '');
    if (!input.name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) return json({ success: false, error: 'Name, valid email, and a password of at least 8 characters are required' }, 400);
    if (state.users.some((item) => item.email === email)) return json({ success: false, error: 'Email already registered' }, 400);
    const record = { id: id(), name: String(input.name).trim(), email, password: await passwordHash(password), university: input.university || '', program: input.program || '', year: input.year || 'Y1', city: 'Kigali', country: 'Rwanda', phone: '', avatar: '', status: 'active', subscription: { plan: 'free', status: 'active' }, created_at: new Date().toISOString() };
    state.users.push(record); state.budgets.push({ id: id(), user_id: record.id, balance: 0, monthly_budget: 0, currency: 'RWF' });
    await saveState(env, state); return json({ success: true, data: { user: publicUser(record), token: await signToken(env, { id: record.id, email }) } });
  }

  if (path === 'auth/login' && request.method === 'POST') {
    const input = await body(request); const email = String(input.email || '').trim().toLowerCase(); const record = state.users.find((item) => item.email === email);
    if (!record || !(await passwordMatches(String(input.password || ''), record.password))) return json({ success: false, error: 'Invalid email or password' }, 401);
    return json({ success: true, data: { user: publicUser(record), token: await signToken(env, { id: record.id, email, isAdmin: state.admins.some((admin) => admin.id === record.id) }) } });
  }

  if (path === 'auth/profile' && request.method === 'GET') { const denied = requireUser(user); return denied || json({ success: true, data: publicUser(user) }); }
  if (path === 'auth/profile' && request.method === 'PUT') {
    const denied = requireUser(user); if (denied) return denied; const input = await body(request);
    for (const key of ['name', 'university', 'program', 'year', 'city', 'country', 'phone', 'avatar', 'looking_for_roommate', 'roommate_budget', 'roommate_move_in', 'roommate_note']) if (input[key] !== undefined) user[key] = input[key];
    await saveState(env, state); return json({ success: true, data: publicUser(user) });
  }

  const segments = path.split('/').filter(Boolean); const collection = listingCollection(segments[0]);
  if (collection) {
    const records = state[collection]; const recordId = segments[1];
    if (!recordId && request.method === 'GET') {
      const search = url.searchParams.get('search')?.toLowerCase(); const mine = url.searchParams.get('mine') === 'true';
      let items = records.filter((item) => mine ? user && item.user_id === user.id : ['available', 'published', 'active', undefined].includes(item.status));
      if (search) items = items.filter((item) => `${item.title || ''} ${item.description || ''} ${item.location || ''}`.toLowerCase().includes(search));
      return json({ success: true, data: items.map((item) => listingResponse(item, state)) });
    }
    if (recordId && request.method === 'GET') { const item = records.find((entry) => entry.id === recordId); return item ? json({ success: true, data: listingResponse(item, state) }) : json({ success: false, error: 'Item not found' }, 404); }
    if (!recordId && request.method === 'POST') {
      const denied = requireUser(user); if (denied) return denied; const input = await body(request);
      if (!input.title) return json({ success: false, error: 'Title is required' }, 400);
      const item = { ...input, id: id(), user_id: user.id, status: state.platform_settings.auto_approve_listings ? (collection === 'houses' ? 'available' : 'published') : 'pending', created_at: new Date().toISOString() };
      records.unshift(item); await saveState(env, state); return json({ success: true, data: item });
    }
    if (recordId && request.method === 'PUT') {
      const denied = requireUser(user); if (denied) return denied; const item = records.find((entry) => entry.id === recordId);
      if (!item) return json({ success: false, error: 'Item not found' }, 404); if (item.user_id !== user.id && !state.admins.some((admin) => admin.id === user.id)) return json({ success: false, error: 'Not authorized' }, 403);
      Object.assign(item, await body(request), { updated_at: new Date().toISOString() }); await saveState(env, state); return json({ success: true, data: item });
    }
    if (recordId && request.method === 'DELETE') {
      const denied = requireUser(user); if (denied) return denied; const index = records.findIndex((entry) => entry.id === recordId && entry.user_id === user.id);
      if (index < 0) return json({ success: false, error: 'Item not found or not authorized' }, 404); records.splice(index, 1); await saveState(env, state); return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  if (path === 'favorites' && request.method === 'GET') { const denied = requireUser(user); return denied || json({ success: true, data: state.favorites.filter((item) => item.user_id === user.id) }); }
  if (path === 'favorites/toggle' && request.method === 'POST') {
    const denied = requireUser(user); if (denied) return denied; const input = await body(request); const index = state.favorites.findIndex((item) => item.user_id === user.id && item.item_id === input.item_id && item.item_type === input.item_type);
    if (index >= 0) state.favorites.splice(index, 1); else state.favorites.push({ id: id(), user_id: user.id, item_id: input.item_id, item_type: input.item_type, created_at: new Date().toISOString() });
    await saveState(env, state); return json({ success: true, data: { favorited: index < 0 } });
  }

  if (path === 'budget' && request.method === 'GET') { const denied = requireUser(user); if (denied) return denied; return json({ success: true, data: { budget: state.budgets.find((item) => item.user_id === user.id) || null, expenses: state.expenses.filter((item) => item.user_id === user.id) } }); }
  if (path === 'budget/balance' && request.method === 'PUT') {
    const denied = requireUser(user); if (denied) return denied; const input = await body(request); let budget = state.budgets.find((item) => item.user_id === user.id); if (!budget) { budget = { id: id(), user_id: user.id, balance: 0, monthly_budget: 0, currency: 'RWF' }; state.budgets.push(budget); }
    if (input.balance !== undefined) budget.balance = Number(input.balance) || 0; if (input.monthly_budget !== undefined) budget.monthly_budget = Number(input.monthly_budget) || 0; await saveState(env, state); return json({ success: true, data: budget });
  }
  if (path === 'budget/expenses' && request.method === 'POST') { const denied = requireUser(user); if (denied) return denied; const input = await body(request); const expense = { id: id(), user_id: user.id, amount: Number(input.amount) || 0, category: input.category || 'Other', description: input.description || '', date: input.date || new Date().toISOString(), created_at: new Date().toISOString() }; state.expenses.unshift(expense); await saveState(env, state); return json({ success: true, data: expense }); }

  if (path.startsWith('admin/')) { const denied = requireAdmin(user, state); if (denied) return denied; return json({ success: false, error: 'This administrative route is still being migrated.' }, 501); }
  return json({ success: false, error: 'Endpoint not found' }, 404);
}
