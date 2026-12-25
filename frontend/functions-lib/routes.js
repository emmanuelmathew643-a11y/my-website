// Student & Public API routes for Student Hub Rwanda (Cloudflare Pages Functions).
import {
  json, id, readBody, isValidEmail, validatePassword, passwordHash, passwordMatches,
  signToken, verifyToken, publicUser, requireUser, requireAdmin, requirePremium, saveState,
  notifyAdmins, DEFAULT_MARKETPLACE_CATEGORIES,
  issueResetCode, verifyResetCode, clearResetCode, sendResetCodeViaResend,
  assignMissingReferralCodes, generateReferralCode, linkReferral, evaluateReferral,
  processQualifiedReferrals, getPremiumBonusStatus, isPremiumUser,
  QUALIFY_DAYS, REWARD_DAYS, DAY_MS, FREE_SUB_REFERRALS, PREMIUM_SUB_REFERRALS,
} from './core.js';
import {
  VERIFIED_RWANDA_PLACES, geocodeRwanda, reverseGeocodeRwanda, estimateRwandaTransport,
} from './transport.js';
import {
  getMomoConfig, verifyMomoAccountHolder, fetchMomoRecentTransactions,
} from './momo.js';

// ---------- Google Token Verification ----------
async function verifyGoogleIdentity(env, { id_token, access_token }) {
  const googleClientId = String(env.GOOGLE_CLIENT_ID || env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const isTrustedAudience = (aud) => !googleClientId || aud === googleClientId;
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
        avatar: info.picture || '',
      };
    }

    if (access_token) {
      const infoResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(access_token)}`);
      if (!infoResp.ok) return null;
      const info = await infoResp.json();
      const aud = info.aud || info.audience || info.issued_to;
      if (!isTrustedAudience(aud)) return null;
      const verified = info.email_verified !== undefined ? info.email_verified : info.verified_email;
      if (!info.email || !isVerifiedEmail(verified)) return null;

      let name = info.name || '';
      let avatar = info.picture || '';
      try {
        const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${access_token}` },
        });
        if (profileResp.ok) {
          const profile = await profileResp.json();
          name = profile.name || name;
          avatar = profile.picture || avatar;
        }
      } catch {}

      const email = String(info.email).toLowerCase();
      return { email, name: name || email.split('@')[0], avatar };
    }
  } catch {
    return null;
  }
  return null;
}

// ---------- Community helpers ----------
function isGroupMember(state, communityId, userId) {
  if (!userId) return false;
  return state.community_members.some((cm) => cm.community_id === communityId && cm.user_id === userId);
}

function isGroupAdmin(state, community, userId) {
  if (!userId || !community) return false;
  if (community.creator_id === userId) return true;
  return state.community_members.some((cm) => cm.community_id === community.id && cm.user_id === userId && cm.role === 'admin');
}

function getJoinStatus(state, communityId, userId) {
  if (!userId) return 'none';
  if (isGroupMember(state, communityId, userId)) return 'member';
  const latestReq = state.community_join_requests
    .filter((r) => r.community_id === communityId && r.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
  return latestReq ? latestReq.status || 'pending' : 'none';
}

function formatCommunityMessage(state, m) {
  const sender = state.users.find((u) => u.id === m.user_id);
  return {
    ...m,
    attachments: Array.isArray(m.attachments) ? m.attachments : [],
    sender_name: sender ? sender.name : 'Student',
    sender_avatar: sender ? sender.avatar : '',
    sender_university: sender ? sender.university : '',
  };
}

function formatCommunityMember(state, community, cm) {
  const u = state.users.find((x) => x.id === cm.user_id);
  const role = community.creator_id === cm.user_id ? 'admin' : (cm.role || 'member');
  return {
    ...cm,
    role,
    is_creator: community.creator_id === cm.user_id,
    name: u ? u.name : 'Student',
    avatar: u ? u.avatar : '',
    university: u ? u.university : '',
    program: u ? u.program : '',
    verified: Boolean(u?.verification?.type),
    verification_type: u?.verification?.type || null,
  };
}

function getActiveCall(state, communityId) {
  const call = state.community_calls.find((c) => c.community_id === communityId && c.status === 'active');
  if (!call) return null;
  const cutoff = Date.now() - 45000;
  const activeParticipants = (call.participants || []).filter(
    (p) => !p.last_seen || new Date(p.last_seen).getTime() >= cutoff
  );
  if (activeParticipants.length !== (call.participants || []).length) {
    call.participants = activeParticipants;
    if (activeParticipants.length === 0) {
      call.status = 'ended';
      call.ended_at = new Date().toISOString();
      return null;
    }
  }
  return { ...call, signals: undefined };
}

// ---------- Payments helpers ----------
function getPlan(state, billingCycle) {
  const s = state.platform_settings || {};
  const plans = {
    monthly: { amount: Number(s.monthly_price || s.premiumMonthlyPrice) || 5000, currency: 'RWF', label: 'Monthly Pass' },
    yearly: { amount: Number(s.yearly_price || s.premiumYearlyPrice) || 50000, currency: 'RWF', label: 'Annual Pass' },
  };
  return plans[billingCycle] || null;
}

function normalizeMsisdn(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.startsWith('250')) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `250${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith('7')) return `250${digits}`;
  return digits;
}

export async function handlePublicAndStudentRoute({ path, segments, method, request, env, state, url, user, admin }) {
  // ===== SETTINGS =====
  if (path === 'settings/public' && method === 'GET') {
    const ps = state.platform_settings || {};
    const announcements = (state.announcements || []).filter((a) => a.status === 'published').slice(0, 6);
    const productCats = (state.products || []).map((p) => p.category).filter(Boolean);
    const customCats = Array.isArray(ps.marketplaceCategories) ? ps.marketplaceCategories : [];
    const marketplaceCategories = Array.from(new Set([...DEFAULT_MARKETPLACE_CATEGORIES, ...customCats, ...productCats]));
    return json({
      success: true,
      data: {
        siteName: ps.platform_name || ps.siteName || 'Student Hub Rwanda',
        supportEmail: ps.support_email || ps.supportEmail || '',
        supportPhone: ps.support_phone || ps.contactPhone || '',
        maintenanceMode: ps.maintenance_mode ?? ps.maintenanceMode ?? false,
        allowRegistrations: ps.allow_registrations ?? ps.allowRegistrations ?? true,
        announcement: ps.announcement || '',
        showAnnouncement: ps.show_announcement || false,
        premiumMonthlyPrice: ps.monthly_price || ps.premiumMonthlyPrice || 5000,
        premiumYearlyPrice: ps.yearly_price || ps.premiumYearlyPrice || 50000,
        momoNumber: ps.momo_number || ps.momoNumber || '',
        announcements,
        marketplaceCategories,
      },
    });
  }

  if (path === 'settings') {
    const denied = requireUser(user);
    if (denied) return denied;
    if (method === 'GET') {
      let s = state.settings.find((x) => x.user_id === user.id);
      if (!s) {
        s = { id: id(), user_id: user.id, theme: 'light', font_size: 'medium', language: 'en', country: 'Rwanda', notifications_enabled: 1, email_notifications: 1 };
        state.settings.push(s);
        await saveState(env, state);
      }
      return json({ success: true, data: s });
    }
    if (method === 'PUT') {
      const input = await readBody(request);
      let s = state.settings.find((x) => x.user_id === user.id);
      if (!s) {
        s = { id: id(), user_id: user.id, theme: 'light', font_size: 'medium', language: 'en', country: 'Rwanda', notifications_enabled: 1 };
        state.settings.push(s);
      }
      for (const k of ['theme', 'font_size', 'language', 'country']) if (input[k] !== undefined) s[k] = input[k];
      if (input.notifications_enabled !== undefined) s.notifications_enabled = input.notifications_enabled ? 1 : 0;
      await saveState(env, state);
      return json({ success: true, data: s });
    }
  }

  // ===== AUTH =====
  if (segments[0] === 'auth') {
    if (path === 'auth/register' && method === 'POST') {
      const ps = state.platform_settings || {};
      if (ps.maintenance_mode || ps.maintenanceMode) return json({ success: false, error: 'The platform is currently under maintenance. Please try again soon.' }, 503);
      if (ps.allow_registrations === false || ps.allowRegistrations === false) return json({ success: false, error: 'New student registrations are currently paused by administration.' }, 403);
      const input = await readBody(request);
      const cleanEmail = String(input.email || '').trim().toLowerCase();
      if (!input.name || !cleanEmail || !input.password) return json({ success: false, error: 'Name, email, and password are required' }, 400);
      if (!isValidEmail(cleanEmail)) return json({ success: false, error: 'Please enter a valid email address' }, 400);
      const pwErr = validatePassword(input.password);
      if (pwErr) return json({ success: false, error: pwErr }, 400);
      if (state.users.some((u) => u.email?.toLowerCase() === cleanEmail)) return json({ success: false, error: 'Email already registered' }, 400);

      const usedCodes = new Set(state.users.map((u) => u.referral_code).filter(Boolean));
      const newUser = {
        id: id(), name: String(input.name).trim(), email: cleanEmail, password: await passwordHash(input.password),
        university: input.university || '', program: input.program || '', year: input.year || 'Y1',
        city: 'Kigali', country: 'Rwanda', phone: '', avatar: '', status: 'active',
        verification: { type: null, status: 'unverified' },
        subscription: { plan: 'free', status: 'active', upgraded_at: null },
        referral_code: generateReferralCode(usedCodes), created_at: new Date().toISOString(),
      };
      state.users.push(newUser);
      linkReferral(state, newUser, input.referral_code);
      state.budgets.push({ id: id(), user_id: newUser.id, balance: 0, monthly_budget: 0, currency: 'RWF', updated_at: new Date().toISOString() });
      state.settings.push({ id: id(), user_id: newUser.id, theme: 'light', font_size: 'medium', language: 'en', country: 'Rwanda', notifications_enabled: 1, email_notifications: 1 });
      await saveState(env, state);
      const token = await signToken(env, { id: newUser.id, email: cleanEmail });
      return json({ success: true, data: { user: publicUser(newUser), token } });
    }

    if (path === 'auth/login' && method === 'POST') {
      const input = await readBody(request);
      const cleanEmail = String(input.email || '').trim().toLowerCase();
      if (!cleanEmail || !input.password) return json({ success: false, error: 'Email and password are required' }, 400);
      const rec = state.users.find((u) => u.email?.toLowerCase() === cleanEmail);
      if (!rec || !rec.password || !(await passwordMatches(String(input.password), rec.password))) {
        return json({ success: false, error: 'Invalid email or password' }, 401);
      }
      const token = await signToken(env, { id: rec.id, email: rec.email });
      return json({ success: true, data: { user: publicUser(rec), token } });
    }

    if (path === 'auth/google' && method === 'POST') {
      const input = await readBody(request);
      const profile = await verifyGoogleIdentity(env, input);
      if (!profile) return json({ success: false, error: 'Could not verify your Google account. Please try again.' }, 401);

      let rec = state.users.find((u) => u.email?.toLowerCase() === profile.email);
      if (!rec) {
        const usedCodes = new Set(state.users.map((u) => u.referral_code).filter(Boolean));
        rec = {
          id: id(), name: profile.name || profile.email.split('@')[0], email: profile.email, password: '',
          university: '', program: '', year: 'Y1', city: 'Kigali', country: 'Rwanda', phone: '',
          avatar: profile.avatar || '', status: 'active',
          verification: { type: null, status: 'unverified' },
          subscription: { plan: 'free', status: 'active', upgraded_at: null },
          referral_code: generateReferralCode(usedCodes), created_at: new Date().toISOString(),
        };
        state.users.push(rec);
        linkReferral(state, rec, input.referral_code);
        state.budgets.push({ id: id(), user_id: rec.id, balance: 0, monthly_budget: 0, currency: 'RWF', updated_at: new Date().toISOString() });
        state.settings.push({ id: id(), user_id: rec.id, theme: 'light', font_size: 'medium', language: 'en', country: 'Rwanda', notifications_enabled: 1, email_notifications: 1 });
        await saveState(env, state);
      }
      const token = await signToken(env, { id: rec.id, email: rec.email });
      return json({ success: true, data: { user: publicUser(rec), token } });
    }

    if (path === 'auth/profile' && method === 'GET') {
      const denied = requireUser(user);
      if (denied) return denied;
      const codesAdded = assignMissingReferralCodes(state);
      const rewarded = processQualifiedReferrals(state);
      if (codesAdded || rewarded.length) await saveState(env, state);
      return json({ success: true, data: publicUser(user) });
    }

    if (path === 'auth/profile' && method === 'PUT') {
      const denied = requireUser(user);
      if (denied) return denied;
      const input = await readBody(request);
      for (const k of ['name', 'university', 'program', 'year', 'city', 'phone', 'country', 'avatar', 'roommate_move_in', 'roommate_note']) {
        if (input[k] !== undefined) user[k] = input[k];
      }
      if (input.looking_for_roommate !== undefined) user.looking_for_roommate = Boolean(input.looking_for_roommate);
      if (input.roommate_budget !== undefined) user.roommate_budget = String(input.roommate_budget);
      await saveState(env, state);
      return json({ success: true, data: publicUser(user) });
    }

    if (path === 'auth/change-password' && method === 'PUT') {
      const denied = requireUser(user);
      if (denied) return denied;
      const input = await readBody(request);
      if (user.password) {
        if (!input.currentPassword || !(await passwordMatches(String(input.currentPassword), user.password))) {
          return json({ success: false, error: 'Current password is incorrect' }, 400);
        }
      }
      const pwErr = validatePassword(input.newPassword);
      if (pwErr) return json({ success: false, error: pwErr }, 400);
      user.password = await passwordHash(input.newPassword);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Password updated successfully' } });
    }

    if (path === 'auth/forgot-password' && method === 'POST') {
      const input = await readBody(request);
      if (!isValidEmail(input.email)) return json({ success: false, error: 'Please enter a valid email address.' }, 400);
      const cleanEmail = String(input.email).trim().toLowerCase();
      const rec = state.users.find((u) => u.email && u.email.toLowerCase() === cleanEmail);
      if (!rec) return json({ success: false, error: 'No account is registered with that email address.' }, 404);
      if (!rec.password) return json({ success: false, error: 'This account uses Google sign-in. Please continue with Google instead.' }, 400);

      const issued = await issueResetCode(env, 'user', cleanEmail);
      if (!issued.ok) {
        const msg = issued.reason === 'cooldown'
          ? `Please wait ${issued.retryAfterSeconds}s before requesting another code.`
          : 'Too many reset requests. Please try again later.';
        return json({ success: false, error: msg, retry_after: issued.retryAfterSeconds }, 429);
      }

      const mail = await sendResetCodeViaResend(env, cleanEmail, issued.code, issued.expiresInMinutes);
      if (!mail.delivered) {
        await clearResetCode(env, 'user', cleanEmail);
        return json({
          success: false,
          error: mail.reason === 'not_configured'
            ? 'Email delivery is not configured yet (add RESEND_API_KEY in Cloudflare Pages Secrets).'
            : 'Could not send reset code email. Please try again later.',
        }, 503);
      }

      return json({ success: true, data: { sent: true, email: cleanEmail, expires_in_minutes: issued.expiresInMinutes } });
    }

    if (path === 'auth/verify-reset-code' && method === 'POST') {
      const input = await readBody(request);
      if (!isValidEmail(input.email) || !input.code) return json({ success: false, error: 'Email and code are required.' }, 400);
      const cleanEmail = String(input.email).trim().toLowerCase();
      const rec = state.users.find((u) => u.email && u.email.toLowerCase() === cleanEmail);
      if (!rec) return json({ success: false, error: 'No account is registered with that email address.' }, 404);

      const result = await verifyResetCode(env, 'user', cleanEmail, input.code);
      if (!result.ok) {
        const msg = result.reason === 'too_many_attempts' ? 'Too many incorrect codes. Please request a new one.' : 'That code is incorrect or has expired.';
        return json({ success: false, error: msg, attempts_left: result.attemptsLeft }, 400);
      }

      await clearResetCode(env, 'user', cleanEmail);
      const reset_token = await signToken(env, { id: rec.id, email: rec.email, purpose: 'password_reset', scope: 'user' }, 600);
      return json({ success: true, data: { reset_token } });
    }

    if (path === 'auth/reset-password' && method === 'POST') {
      const input = await readBody(request);
      if (!input.reset_token || !input.password) return json({ success: false, error: 'Reset token and new password are required.' }, 400);
      const pwErr = validatePassword(input.password);
      if (pwErr) return json({ success: false, error: pwErr }, 400);

      const decoded = await verifyToken(env, input.reset_token);
      if (!decoded || decoded.purpose !== 'password_reset' || decoded.scope !== 'user') {
        return json({ success: false, error: 'This reset session has expired or is invalid. Please request a new code.' }, 400);
      }

      const rec = state.users.find((u) => u.id === decoded.id);
      if (!rec) return json({ success: false, error: 'User not found.' }, 404);

      rec.password = await passwordHash(input.password);
      await clearResetCode(env, 'user', rec.email);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Password updated successfully. You can now sign in.' } });
    }
  }

  // ===== HOUSING =====
  if (segments[0] === 'housing') {
    if (segments[1] === 'mine' && method === 'GET') {
      const denied = requireUser(user);
      if (denied) return denied;
      return json({ success: true, data: state.houses.filter((h) => h.user_id === user.id) });
    }
    if (segments[1] === 'roommates' && method === 'GET') {
      const denied = requireUser(user);
      if (denied) return denied;
      const uni = (url.searchParams.get('university') || '').toLowerCase();
      const loc = (url.searchParams.get('location') || '').toLowerCase();
      let people = state.users.filter((u) => u.looking_for_roommate === true && u.id !== user.id);
      if (uni) people = people.filter((u) => (u.university || '').toLowerCase().includes(uni));
      if (loc) people = people.filter((u) => (u.city || '').toLowerCase().includes(loc));
      return json({
        success: true,
        data: people.map((u) => ({
          id: u.id, name: u.name, avatar: u.avatar || '', university: u.university || '',
          program: u.program || '', year: u.year || '', city: u.city || '',
          roommate_budget: u.roommate_budget || '', roommate_move_in: u.roommate_move_in || '',
          roommate_note: u.roommate_note || '', phone: u.phone || '', email: u.email || '',
        })),
      });
    }
    if (!segments[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const loc = (url.searchParams.get('location') || '').toLowerCase();
      const minPrice = url.searchParams.get('minPrice');
      const maxPrice = url.searchParams.get('maxPrice');
      const rooms = url.searchParams.get('rooms');
      const type = url.searchParams.get('type');
      let houses = state.houses
        .filter((h) => ['available', 'published', undefined].includes(h.status) || (user && h.user_id === user.id))
        .map((h) => {
          const owner = state.users.find((u) => u.id === h.user_id);
          return { ...h, owner_name: owner?.name || h.owner_name || 'Landlord', owner_phone: owner?.phone || h.contact_phone || '' };
        });
      if (search) houses = houses.filter((h) => `${h.title || ''} ${h.description || ''} ${h.location || ''}`.toLowerCase().includes(search));
      if (loc) houses = houses.filter((h) => (h.location || '').toLowerCase().includes(loc));
      if (minPrice) houses = houses.filter((h) => Number(h.price) >= Number(minPrice));
      if (maxPrice) houses = houses.filter((h) => Number(h.price) <= Number(maxPrice));
      if (rooms) houses = houses.filter((h) => Number(h.rooms) >= Number(rooms));
      if (type) houses = houses.filter((h) => (h.type || '').toLowerCase() === type.toLowerCase());
      return json({ success: true, data: houses });
    }
    if (segments[1] && method === 'GET') {
      const h = state.houses.find((x) => x.id === segments[1]);
      if (!h) return json({ success: false, error: 'Housing listing not found' }, 404);
      const owner = state.users.find((u) => u.id === h.user_id);
      return json({ success: true, data: { ...h, owner_name: owner?.name || h.owner_name || 'Landlord', owner_phone: owner?.phone || h.contact_phone || '', owner_email: owner?.email || h.contact_email || '' } });
    }
    if (!segments[1] && method === 'POST') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const input = await readBody(request);
      if (!input.title || !input.description || input.price === undefined || !input.location) {
        return json({ success: false, error: 'Title, description, price, and location are required' }, 400);
      }
      const newHouse = {
        ...input, id: id(), user_id: user.id, currency: 'RWF',
        price: Number(input.price), rooms: Number(input.rooms) || 1, bathrooms: Number(input.bathrooms) || 1,
        images: typeof input.images === 'string' ? input.images : JSON.stringify(Array.isArray(input.images) ? input.images : []),
        amenities: typeof input.amenities === 'string' ? input.amenities : JSON.stringify(Array.isArray(input.amenities) ? input.amenities : []),
        status: state.platform_settings?.auto_approve_listings ? 'available' : 'pending',
        created_at: new Date().toISOString(),
      };
      state.houses.unshift(newHouse);
      await saveState(env, state);
      return json({ success: true, data: newHouse });
    }
    if (segments[1] && method === 'PUT') {
      const denied = requireUser(user);
      if (denied) return denied;
      const h = state.houses.find((x) => x.id === segments[1]);
      if (!h) return json({ success: false, error: 'Housing not found' }, 404);
      if (h.user_id !== user.id && !admin) return json({ success: false, error: 'Not authorized' }, 403);
      const input = await readBody(request);
      Object.assign(h, input, { id: h.id, user_id: h.user_id, updated_at: new Date().toISOString() });
      await saveState(env, state);
      return json({ success: true, data: h });
    }
    if (segments[1] && method === 'DELETE') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const idx = state.houses.findIndex((x) => x.id === segments[1] && x.user_id === user.id);
      if (idx === -1) return json({ success: false, error: 'Not found or not authorized' }, 404);
      state.houses.splice(idx, 1);
      state.favorites = state.favorites.filter((f) => !(f.item_id === segments[1] && f.item_type === 'housing'));
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== MARKETPLACE =====
  if (segments[0] === 'marketplace') {
    if (segments[1] === 'mine' && method === 'GET') {
      const denied = requireUser(user);
      if (denied) return denied;
      return json({ success: true, data: state.products.filter((p) => p.user_id === user.id) });
    }
    if (!segments[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const cat = (url.searchParams.get('category') || '').toLowerCase();
      const cond = (url.searchParams.get('condition') || '').toLowerCase();
      let items = state.products
        .filter((p) => ['available', 'active', 'published', undefined].includes(p.status) || (user && p.user_id === user.id))
        .map((p) => {
          const seller = state.users.find((u) => u.id === p.user_id);
          return { ...p, seller_name: seller?.name || p.sellerName || 'Student Seller', seller_phone: seller?.phone || p.contact_phone || '' };
        });
      if (search) items = items.filter((p) => `${p.title || ''} ${p.description || ''}`.toLowerCase().includes(search));
      if (cat && cat !== 'all') items = items.filter((p) => (p.category || '').toLowerCase() === cat);
      if (cond) items = items.filter((p) => (p.condition || '').toLowerCase() === cond);
      return json({ success: true, data: items });
    }
    if (segments[1] && method === 'GET') {
      const p = state.products.find((x) => x.id === segments[1]);
      if (!p) return json({ success: false, error: 'Product not found' }, 404);
      const seller = state.users.find((u) => u.id === p.user_id);
      return json({ success: true, data: { ...p, seller_name: seller?.name || p.sellerName || 'Student', seller_phone: seller?.phone || p.contact_phone || '', seller_email: seller?.email || p.contact_email || '' } });
    }
    if (!segments[1] && method === 'POST') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const input = await readBody(request);
      if (!input.title || !input.description || input.price === undefined) return json({ success: false, error: 'Title, description, and price are required' }, 400);
      const newProd = {
        ...input, id: id(), user_id: user.id, price: Number(input.price), currency: 'RWF',
        category: input.category || 'General', condition: input.condition || 'Used - Good', location: input.location || 'Kigali',
        images: typeof input.images === 'string' ? input.images : JSON.stringify(Array.isArray(input.images) ? input.images : []),
        status: state.platform_settings?.auto_approve_listings ? 'available' : 'pending',
        created_at: new Date().toISOString(),
      };
      state.products.unshift(newProd);
      await saveState(env, state);
      return json({ success: true, data: newProd });
    }
    if (segments[1] && method === 'PUT') {
      const denied = requireUser(user);
      if (denied) return denied;
      const p = state.products.find((x) => x.id === segments[1]);
      if (!p) return json({ success: false, error: 'Product not found' }, 404);
      if (p.user_id !== user.id && !admin) return json({ success: false, error: 'Not authorized' }, 403);
      const input = await readBody(request);
      Object.assign(p, input, { id: p.id, user_id: p.user_id, updated_at: new Date().toISOString() });
      await saveState(env, state);
      return json({ success: true, data: p });
    }
    if (segments[1] && method === 'DELETE') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const idx = state.products.findIndex((x) => x.id === segments[1] && x.user_id === user.id);
      if (idx === -1) return json({ success: false, error: 'Not found or not authorized' }, 404);
      state.products.splice(idx, 1);
      state.favorites = state.favorites.filter((f) => !(f.item_id === segments[1] && f.item_type === 'marketplace'));
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== OPPORTUNITIES =====
  if (segments[0] === 'opportunities') {
    if (!segments[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const type = (url.searchParams.get('type') || '').toLowerCase();
      const loc = (url.searchParams.get('location') || '').toLowerCase();
      let opps = state.opportunities
        .filter((o) => ['active', 'published', undefined].includes(o.status) || (user && o.user_id === user.id))
        .map((o) => {
          const poster = state.users.find((u) => u.id === o.user_id);
          return { ...o, poster_name: poster?.name || 'Employer' };
        });
      if (search) opps = opps.filter((o) => `${o.title || ''} ${o.company || ''} ${o.description || ''}`.toLowerCase().includes(search));
      if (type && type !== 'all') opps = opps.filter((o) => (o.type || '').toLowerCase() === type);
      if (loc) opps = opps.filter((o) => (o.location || '').toLowerCase().includes(loc));
      return json({ success: true, data: opps });
    }
    if (segments[1] && !segments[2] && method === 'GET') {
      const o = state.opportunities.find((x) => x.id === segments[1]);
      if (!o) return json({ success: false, error: 'Opportunity not found' }, 404);
      const hasApplied = user ? state.applications.some((a) => a.opportunity_id === o.id && a.user_id === user.id) : false;
      return json({ success: true, data: { ...o, has_applied: hasApplied } });
    }
    if (segments[1] && segments[2] === 'apply' && method === 'POST') {
      const denied = requireUser(user);
      if (denied) return denied;
      const o = state.opportunities.find((x) => x.id === segments[1]);
      if (!o) return json({ success: false, error: 'Opportunity not found' }, 404);
      if (state.applications.some((a) => a.opportunity_id === o.id && a.user_id === user.id)) return json({ success: false, error: 'Already applied' }, 400);
      const input = await readBody(request);
      state.applications.push({ id: id(), opportunity_id: o.id, user_id: user.id, cover_letter: input.cover_letter || '', resume_link: input.resume_link || '', applied_at: new Date().toISOString() });
      await saveState(env, state);
      return json({ success: true, data: { message: 'Application submitted successfully' } });
    }
    if (!segments[1] && method === 'POST') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const input = await readBody(request);
      if (!input.title || !input.company || !input.description) return json({ success: false, error: 'Title, company, and description are required' }, 400);
      const newOpp = {
        ...input, id: id(), user_id: user.id, type: input.type || 'Internship', location: input.location || 'Kigali',
        remote_possible: input.remote_possible ? 1 : 0,
        images: typeof input.images === 'string' ? input.images : JSON.stringify(Array.isArray(input.images) ? input.images : []),
        status: state.platform_settings?.auto_approve_listings ? 'active' : 'pending',
        created_at: new Date().toISOString(),
      };
      state.opportunities.unshift(newOpp);
      await saveState(env, state);
      return json({ success: true, data: newOpp });
    }
    if (segments[1] && method === 'DELETE') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const idx = state.opportunities.findIndex((x) => x.id === segments[1] && x.user_id === user.id);
      if (idx === -1) return json({ success: false, error: 'Opportunity not found or not authorized' }, 404);
      state.opportunities.splice(idx, 1);
      state.favorites = state.favorites.filter((f) => !(f.item_id === segments[1] && f.item_type === 'opportunity'));
      await saveState(env, state);
      return json({ success: true, data: { message: 'Opportunity deleted' } });
    }
  }

  // ===== EVENTS =====
  if (segments[0] === 'events') {
    const published = () => state.events.filter((e) => (e.status || 'published') === 'published');
    if (!segments[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const cat = url.searchParams.get('category');
      let events = published();
      if (search) events = events.filter((e) => e.title?.toLowerCase().includes(search) || e.location?.toLowerCase().includes(search) || e.organizer?.toLowerCase().includes(search));
      if (cat && cat !== 'All') events = events.filter((e) => e.category === cat);
      const categories = [...new Set(published().map((e) => e.category).filter(Boolean))];
      const list = [...events].sort((a, b) => (new Date(a.date).getTime() || 0) - (new Date(b.date).getTime() || 0)).map((e) => {
        const regs = e.registrations || [];
        return { ...e, registered_count: regs.length, is_registered: user ? regs.some((r) => r.user_id === user.id) : false };
      });
      return json({ success: true, data: { events: list, total: list.length, categories } });
    }
    if (segments[1] && !segments[2] && method === 'GET') {
      const e = published().find((x) => x.id === segments[1]);
      if (!e) return json({ success: false, error: 'Event not found' }, 404);
      const regs = e.registrations || [];
      return json({ success: true, data: { ...e, registered_count: regs.length, is_registered: user ? regs.some((r) => r.user_id === user.id) : false } });
    }
    if (segments[1] && segments[2] === 'register' && method === 'POST') {
      const denied = requireUser(user);
      if (denied) return denied;
      const e = state.events.find((x) => x.id === segments[1]);
      if (!e) return json({ success: false, error: 'Event not found' }, 404);
      if (!Array.isArray(e.registrations)) e.registrations = [];
      if (e.registrations.some((r) => r.user_id === user.id)) return json({ success: false, error: 'You are already registered for this event' }, 400);
      if (Number(e.capacity) > 0 && e.registrations.length >= Number(e.capacity)) return json({ success: false, error: 'This event is fully booked' }, 400);
      e.registrations.push({ id: id(), user_id: user.id, name: user.name || 'Student', email: user.email || '', registered_at: new Date().toISOString() });
      e.registered_count = e.registrations.length;
      await saveState(env, state);
      return json({ success: true, data: { registered_count: e.registered_count, is_registered: true } });
    }
  }

  // ===== SERVICES & REAL-LIFE RWANDA TRANSPORT =====
  if (segments[0] === 'services') {
    if (segments[1] === 'transport') {
      if (segments[2] === 'places' && method === 'GET') return json({ success: true, data: VERIFIED_RWANDA_PLACES });
      if (segments[2] === 'geocode' && method === 'GET') {
        const q = String(url.searchParams.get('q') || '').trim();
        return json({ success: true, data: await geocodeRwanda(q) });
      }
      if (segments[2] === 'reverse' && method === 'GET') {
        const lat = Number(url.searchParams.get('lat'));
        const lng = Number(url.searchParams.get('lng'));
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return json({ success: false, error: 'Valid lat and lng are required' }, 400);
        return json({ success: true, data: await reverseGeocodeRwanda(lat, lng) });
      }
      if (segments[2] === 'estimate' && method === 'POST') {
        const input = await readBody(request);
        const fLat = Number(input.from?.lat), fLng = Number(input.from?.lng);
        const tLat = Number(input.to?.lat), tLng = Number(input.to?.lng);
        if (!Number.isFinite(fLat) || !Number.isFinite(fLng) || !Number.isFinite(tLat) || !Number.isFinite(tLng)) {
          return json({ success: false, error: 'Valid origin and destination coordinates are required.' }, 400);
        }
        const est = await estimateRwandaTransport({ lat: fLat, lng: fLng, name: input.from?.name || '' }, { lat: tLat, lng: tLng, name: input.to?.name || '' });
        return json({ success: true, data: est });
      }
    }

    if (!segments[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const cat = (url.searchParams.get('category') || '').toLowerCase();
      const loc = (url.searchParams.get('location') || '').toLowerCase();
      let list = state.services.filter((s) => !s.status || ['available', 'active', 'published'].includes(s.status) || (user && s.user_id === user.id));
      if (search) list = list.filter((s) => `${s.title || ''} ${s.description || ''} ${s.category || ''}`.toLowerCase().includes(search));
      if (cat && cat !== 'all') list = list.filter((s) => (s.category || '').toLowerCase() === cat);
      if (loc) list = list.filter((s) => (s.location || '').toLowerCase().includes(loc));
      return json({
        success: true,
        data: list.map((s) => {
          const p = state.users.find((u) => u.id === s.user_id);
          return { ...s, provider_name: p?.name || s.provider_name || 'Student Provider', provider_university: p?.university || '' };
        }),
      });
    }
    if (!segments[1] && method === 'POST') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const input = await readBody(request);
      if (!input.title || !input.description || !input.category) return json({ success: false, error: 'Title, category, and description are required' }, 400);
      const item = {
        ...input, id: id(), user_id: user.id, price: Number(input.price) || 0,
        status: state.platform_settings?.auto_approve_listings ? 'active' : 'pending',
        created_at: new Date().toISOString(),
      };
      state.services.unshift(item);
      await saveState(env, state);
      return json({ success: true, data: item });
    }
    if (segments[1] && method === 'DELETE') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const idx = state.services.findIndex((s) => s.id === segments[1] && s.user_id === user.id);
      if (idx === -1) return json({ success: false, error: 'Service not found or not authorized' }, 404);
      state.services.splice(idx, 1);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== FAVORITES =====
  if (segments[0] === 'favorites') {
    const denied = requireUser(user);
    if (denied) return denied;
    if (path === 'favorites/ids' && method === 'GET') {
      return json({ success: true, data: state.favorites.filter((f) => f.user_id === user.id).map((f) => f.item_id) });
    }
    if (path === 'favorites' && method === 'GET') {
      const grouped = { housing: [], marketplace: [], community: [], opportunity: [], service: [] };
      state.favorites.filter((f) => f.user_id === user.id).forEach((fav) => {
        let item = null;
        if (fav.item_type === 'housing') item = state.houses.find((h) => h.id === fav.item_id);
        else if (fav.item_type === 'marketplace') item = state.products.find((p) => p.id === fav.item_id);
        else if (fav.item_type === 'community') item = state.communities.find((c) => c.id === fav.item_id);
        else if (fav.item_type === 'opportunity') item = state.opportunities.find((o) => o.id === fav.item_id);
        else if (fav.item_type === 'service') item = state.services.find((s) => s.id === fav.item_id);
        if (item && grouped[fav.item_type]) grouped[fav.item_type].push({ ...fav, item });
      });
      return json({ success: true, data: grouped });
    }
    if (path === 'favorites/toggle' && method === 'POST') {
      const input = await readBody(request);
      if (!input.item_id || !input.item_type) return json({ success: false, error: 'item_id and item_type required' }, 400);
      const idx = state.favorites.findIndex((f) => f.user_id === user.id && f.item_id === input.item_id && f.item_type === input.item_type);
      if (idx !== -1) {
        state.favorites.splice(idx, 1);
        await saveState(env, state);
        return json({ success: true, data: { favorited: false, item_id: input.item_id, item_type: input.item_type } });
      }
      const newFav = { id: id(), user_id: user.id, item_id: input.item_id, item_type: input.item_type, created_at: new Date().toISOString() };
      state.favorites.push(newFav);
      await saveState(env, state);
      return json({ success: true, data: { favorited: true, item_id: input.item_id, item_type: input.item_type, id: newFav.id } });
    }
    if (segments[1] && method === 'DELETE') {
      const idx = state.favorites.findIndex((f) => (f.id === segments[1] || f.item_id === segments[1]) && f.user_id === user.id);
      if (idx !== -1) {
        state.favorites.splice(idx, 1);
        await saveState(env, state);
      }
      return json({ success: true, data: { message: 'Removed from favorites' } });
    }
  }

  // ===== BUDGETING =====
  if (segments[0] === 'budget') {
    const denied = requireUser(user);
    if (denied) return denied;
    if (path === 'budget' && method === 'GET') {
      let budget = state.budgets.find((b) => b.user_id === user.id);
      if (!budget) {
        budget = { id: id(), user_id: user.id, balance: 0, monthly_budget: 0, currency: 'RWF', updated_at: new Date().toISOString() };
        state.budgets.push(budget);
        await saveState(env, state);
      }
      const expenses = state.expenses.filter((e) => e.user_id === user.id);
      const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
      const byCategory = {};
      expenses.forEach((e) => { byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount); });
      return json({ success: true, data: { budget, expenses, totalExpenses, byCategory } });
    }
    if (path === 'budget/balance' && method === 'PUT') {
      const input = await readBody(request);
      let budget = state.budgets.find((b) => b.user_id === user.id);
      if (!budget) {
        budget = { id: id(), user_id: user.id, balance: 0, monthly_budget: 0, currency: 'RWF', updated_at: new Date().toISOString() };
        state.budgets.push(budget);
      }
      if (input.balance !== undefined) budget.balance = Number(input.balance) || 0;
      if (input.monthly_budget !== undefined) budget.monthly_budget = Number(input.monthly_budget) || 0;
      budget.updated_at = new Date().toISOString();
      await saveState(env, state);
      return json({ success: true, data: budget });
    }
    if (path === 'budget/expenses' && method === 'POST') {
      const input = await readBody(request);
      if (!input.amount || !input.category) return json({ success: false, error: 'Amount and category are required' }, 400);
      const exp = { id: id(), user_id: user.id, amount: Number(input.amount), category: input.category, description: input.description || '', date: input.date || new Date().toISOString() };
      state.expenses.unshift(exp);
      await saveState(env, state);
      return json({ success: true, data: exp });
    }
    if (segments[1] === 'expenses' && segments[2] && method === 'DELETE') {
      const idx = state.expenses.findIndex((e) => e.id === segments[2] && e.user_id === user.id);
      if (idx === -1) return json({ success: false, error: 'Expense not found' }, 404);
      state.expenses.splice(idx, 1);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Expense deleted' } });
    }
    if (path === 'budget/insights' && method === 'GET') {
      const budget = state.budgets.find((b) => b.user_id === user.id);
      const expenses = state.expenses.filter((e) => e.user_id === user.id);
      const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
      const byCategory = {};
      expenses.forEach((e) => { byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount); });
      const insights = [];
      const topCat = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
      if (topCat && totalExpenses > 0) {
        insights.push({ id: '1', type: 'info', title: 'Top Spending Category', description: `Your highest expense is in ${topCat[0]} at ${Number(topCat[1]).toLocaleString()} RWF (${Math.round((topCat[1] / totalExpenses) * 100)}% of your expenses).` });
      }
      if (budget && budget.monthly_budget > 0) {
        const pct = Math.round((totalExpenses / budget.monthly_budget) * 100);
        insights.push(
          pct > 80
            ? { id: '2', type: 'warning', title: 'Monthly Budget Limit Warning', description: `You have used ${pct}% of your monthly allowance (${totalExpenses.toLocaleString()} / ${budget.monthly_budget.toLocaleString()} RWF).` }
            : { id: '2', type: 'tip', title: 'Student Budget on Track', description: `You have used ${pct}% of your monthly allowance with ${Math.max(0, budget.monthly_budget - totalExpenses).toLocaleString()} RWF remaining.` }
        );
      }
      insights.push({ id: '3', type: 'info', title: 'Average Daily Spending', description: `You spend approximately ${(expenses.length ? Math.round(totalExpenses / 30) : 0).toLocaleString()} RWF daily.` });
      insights.push({ id: '4', type: 'tip', title: 'MTN MoMo & Market Bargaining Tip', description: 'Paying merchants directly with MoMo Pay codes avoids agent withdrawal fees in Kimironko or Nyabugogo.' });
      return json({ success: true, data: { insights, totalExpenses, byCategory, budget } });
    }
    if (path === 'budget/momo/transactions' && method === 'GET') {
      const cfg = getMomoConfig(env);
      if (!Array.isArray(state.momo_transactions)) state.momo_transactions = [];
      const refresh = url.searchParams.get('refresh') === '1' || url.searchParams.get('refresh') === 'true';
      let mine = state.momo_transactions.filter((t) => t.user_id === user.id);
      if ((mine.length === 0 || refresh) && cfg.hasLiveHistory) {
        const fetched = await fetchMomoRecentTransactions(env, { phone: user?.phone || user?.momo_link?.msisdn, limit: 10 });
        const existingRefs = new Set(mine.map((t) => t.external_reference));
        const imported = fetched
          .filter((t) => !existingRefs.has(t.external_reference))
          .map((t) => ({ ...t, id: id(), user_id: user.id, status: 'pending', category: null, created_at: new Date().toISOString() }));
        if (imported.length) {
          state.momo_transactions.unshift(...imported);
          await saveState(env, state);
          mine = state.momo_transactions.filter((t) => t.user_id === user.id);
        }
      }
      const pending = mine.filter((t) => t.status === 'pending');
      return json({
        success: true,
        data: { connected: cfg.hasLiveHistory, credentialsConfigured: cfg.isConfigured, transactions: mine, pending, pendingCount: pending.length },
      });
    }
    if (segments[1] === 'momo' && segments[2] === 'transactions' && segments[3] && segments[4] === 'categorize' && method === 'POST') {
      const input = await readBody(request);
      if (!input.category) return json({ success: false, error: 'Category is required' }, 400);
      if (!Array.isArray(state.momo_transactions)) state.momo_transactions = [];
      const tx = state.momo_transactions.find((t) => t.id === segments[3] && t.user_id === user.id);
      if (!tx) return json({ success: false, error: 'Transaction not found' }, 404);
      if (tx.status === 'categorized') return json({ success: false, error: 'Transaction already categorised' }, 400);
      let budget = state.budgets.find((b) => b.user_id === user.id);
      if (!budget) {
        budget = { id: id(), user_id: user.id, balance: 0, monthly_budget: 0, currency: 'RWF', updated_at: new Date().toISOString() };
        state.budgets.push(budget);
      }
      const amount = Number(tx.amount) || 0;
      if (tx.type === 'received') {
        budget.balance = Number(budget.balance || 0) + amount;
      } else {
        state.expenses.unshift({
          id: id(), user_id: user.id, amount, category: input.category,
          description: tx.description ? `${tx.description} • ${tx.party}` : `MTN MoMo payment to ${tx.party}`,
          date: tx.occurred_at || new Date().toISOString(),
        });
        budget.balance = Number(budget.balance || 0) - amount;
      }
      budget.updated_at = new Date().toISOString();
      tx.status = 'categorized';
      tx.category = input.category;
      tx.categorized_at = new Date().toISOString();
      await saveState(env, state);
      return json({ success: true, data: { transaction: tx, budget } });
    }
    if (path === 'budget/momo/verify' && method === 'GET') {
      const cfg = getMomoConfig(env);
      return json({ success: true, data: user?.momo_link || null, configured: cfg.isConfigured });
    }
    if (path === 'budget/momo/verify' && method === 'POST') {
      const input = await readBody(request);
      if (!input.msisdn) return json({ success: false, error: 'MoMo number is required' }, 400);
      const result = await verifyMomoAccountHolder(env, input.msisdn);
      if (!result.success) return json({ success: false, error: result.error }, 400);
      user.momo_link = { msisdn: result.msisdn, name: result.name, verified_at: new Date().toISOString() };
      await saveState(env, state);
      return json({ success: true, data: user.momo_link });
    }
    if (path === 'budget/momo/verify' && method === 'DELETE') {
      delete user.momo_link;
      await saveState(env, state);
      return json({ success: true, data: null });
    }
  }

  // ===== VERIFICATION =====
  if (segments[0] === 'verification') {
    const denied = requireUser(user);
    if (denied) return denied;
    if (path === 'verification/my' && method === 'GET') {
      const requests = state.verification_requests.filter((r) => r.user_id === user.id).sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));
      return json({ success: true, data: { verification: user.verification || { type: null, status: 'unverified' }, latestRequest: requests[0] || null, history: requests } });
    }
    if (path === 'verification/request' && method === 'POST') {
      const input = await readBody(request);
      const REQUIRED = { student: ['full_name', 'university', 'student_id'], seller: ['full_name', 'national_id', 'phone'], agent: ['full_name', 'national_id', 'phone', 'agency_name'] };
      if (!['student', 'seller', 'agent'].includes(input.type)) return json({ success: false, error: 'Invalid verification type.' }, 400);
      if (state.verification_requests.some((r) => r.user_id === user.id && r.status === 'pending')) return json({ success: false, error: 'You already have a verification request under review.' }, 400);
      const details = input.details || {};
      const missing = (REQUIRED[input.type] || []).filter((f) => !String(details[f] || '').trim());
      if (missing.length) return json({ success: false, error: `Missing required information: ${missing.join(', ')}.` }, 400);
      if (!Array.isArray(input.documents) || !input.documents.length) return json({ success: false, error: 'Please upload at least one supporting document.' }, 400);
      const reqRecord = { id: id(), user_id: user.id, user_name: user.name, user_email: user.email, type: input.type, status: 'pending', details, documents: input.documents, submitted_at: new Date().toISOString() };
      state.verification_requests.unshift(reqRecord);
      notifyAdmins(state, { title: 'New verification request', message: `${user.name} requested ${input.type} verification.`, type: 'info', link: '/admin/verifications' });
      await saveState(env, state);
      return json({ success: true, data: reqRecord });
    }
    if (segments[1] === 'request' && segments[2] && method === 'DELETE') {
      const idx = state.verification_requests.findIndex((r) => r.id === segments[2] && r.user_id === user.id);
      if (idx === -1) return json({ success: false, error: 'Request not found' }, 404);
      if (state.verification_requests[idx].status !== 'pending') return json({ success: false, error: 'Only pending requests can be cancelled.' }, 400);
      state.verification_requests.splice(idx, 1);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Verification request cancelled.' } });
    }
  }

  // ===== REFERRALS =====
  if (path === 'referrals/me' && method === 'GET') {
    const denied = requireUser(user);
    if (denied) return denied;
    const codesAdded = assignMissingReferralCodes(state);
    const rewarded = processQualifiedReferrals(state);
    if (codesAdded || rewarded.length) await saveState(env, state);

    const siteBase = new URL(request.url).origin;
    const maskEmail = (email) => {
      if (!email || !email.includes('@')) return '';
      const [l, d] = email.split('@');
      return `${l.slice(0, 1)}${'*'.repeat(Math.max(l.length - 1, 2))}@${d}`;
    };
    const referrals = state.referrals
      .filter((r) => r.referrer_id === user.id)
      .map((r) => {
        const ev = evaluateReferral(r, state);
        const refd = ev.referred;
        return {
          id: r.id, referred_user_id: r.referred_user_id, name: refd?.name || 'Student',
          email: refd ? maskEmail(refd.email) : '', university: refd?.university || '',
          joined_at: refd?.created_at || r.created_at, status: r.status, rewarded_at: r.rewarded_at || null,
          reward_days: r.reward_days || REWARD_DAYS, reward_type: r.reward_type || null,
          required_sub_referrals: ev.requiredSubReferrals,
          criteria: {
            account_created: ev.accountCreated, used_one_day: ev.usedOneDay, active_hours: ev.activeHours,
            hours_remaining: ev.hoursRemaining, has_referred_another: ev.hasReferredAnother,
            sub_referrals_count: ev.subReferralsCount, required_sub_referrals: ev.requiredSubReferrals,
            steps_completed: (ev.accountCreated ? 1 : 0) + (ev.usedOneDay ? 1 : 0) + (ev.hasReferredAnother ? 1 : 0),
            is_qualified: ev.isQualified,
          },
        };
      })
      .sort((a, b) => new Date(b.joined_at) - new Date(a.joined_at));
    const qualified = referrals.filter((r) => r.status === 'qualified').length;
    const premiumMember = isPremiumUser(user);
    return json({
      success: true,
      data: {
        referral_code: user.referral_code,
        share_link: `${siteBase}/register?ref=${user.referral_code}`,
        is_premium: premiumMember,
        wallet: { balance: user.wallet?.balance || 0, currency: user.wallet?.currency || 'RWF' },
        premium_goal: getPremiumBonusStatus(user, state),
        stats: { total: referrals.length, qualified, pending: referrals.length - qualified, days_earned: qualified * REWARD_DAYS, qualify_days: QUALIFY_DAYS, reward_days: REWARD_DAYS, required_sub_referrals: premiumMember ? PREMIUM_SUB_REFERRALS : FREE_SUB_REFERRALS },
        subscription: user.subscription,
        my_invitation: null,
        referrals,
      },
    });
  }

  // ===== PAYMENTS (Manual MoMo + Admin Confirm) =====
  if (segments[0] === 'payments') {
    if (path === 'payments/momo-request' && method === 'POST') {
      const denied = requireUser(user);
      if (denied) return denied;
      const input = await readBody(request);
      if (!input.phone) return json({ success: false, error: 'Your MoMo phone number is required.' }, 400);
      if (!input.screenshot_url) return json({ success: false, error: 'A screenshot of your MoMo payment is required.' }, 400);
      const plan = getPlan(state, input.billing_cycle || 'monthly');
      if (!plan) return json({ success: false, error: 'Invalid billing cycle.' }, 400);
      const msisdn = normalizeMsisdn(input.phone);
      if (!/^2507\d{8}$/.test(msisdn)) return json({ success: false, error: 'Please enter a valid Rwandan mobile number (e.g. 0788123456).' }, 400);
      const momoNumber = String(state.platform_settings?.momo_number || state.platform_settings?.momoNumber || '').trim();
      if (!momoNumber) return json({ success: false, error: 'Platform MTN MoMo number has not been configured yet. Please contact an administrator.' }, 400);

      const existing = state.payments.find((p) => p.user_id === user.id && p.provider === 'mtn_momo' && p.status === 'pending');
      const fields = {
        phone: `+${msisdn}`, billing_cycle: input.billing_cycle || 'monthly', amount: plan.amount, currency: plan.currency,
        momo_number: momoNumber, screenshot_url: input.screenshot_url, transaction_ref: input.transaction_ref || '',
        sender_name: input.sender_name || user.name || '', note: input.note || '', updated_at: new Date().toISOString(),
      };
      if (existing) {
        Object.assign(existing, fields);
        notifyAdmins(state, { title: 'MoMo payment updated', message: `${user.name} updated their Premium payment proof.`, type: 'warning', payment_id: existing.id });
        await saveState(env, state);
        return json({ success: true, data: { reference_id: existing.momo_reference_id, payment_id: existing.id, status: 'pending_manual', momo_number: momoNumber, amount: plan.amount, currency: plan.currency, message: 'Your payment proof has been updated and is awaiting admin review.' } });
      }
      const payment = { id: id(), user_id: user.id, provider: 'mtn_momo', momo_reference_id: id(), ...fields, status: 'pending', payment_method: 'momo', created_at: new Date().toISOString() };
      state.payments.push(payment);
      notifyAdmins(state, { title: 'New MoMo payment to verify', message: `${user.name} submitted a Premium payment of ${plan.amount.toLocaleString()} RWF.`, type: 'warning', payment_id: payment.id });
      await saveState(env, state);
      return json({ success: true, data: { reference_id: payment.momo_reference_id, payment_id: payment.id, status: 'pending_manual', momo_number: momoNumber, amount: plan.amount, currency: plan.currency, message: 'Your payment proof was submitted. An administrator will verify it shortly.' } });
    }

    if (path === 'payments/momo-status' && method === 'POST') {
      const denied = requireUser(user);
      if (denied) return denied;
      const input = await readBody(request);
      const p = state.payments.find((x) => x.provider === 'mtn_momo' && ((input.payment_id && x.id === input.payment_id) || (input.reference_id && x.momo_reference_id === input.reference_id)));
      if (!p) return json({ success: false, error: 'Payment not found.' }, 404);
      if (p.user_id !== user.id) return json({ success: false, error: 'Not authorized' }, 403);
      return json({ success: true, data: { status: p.status, rejection_reason: p.rejection_reason || null, user: p.status === 'succeeded' ? publicUser(user) : undefined } });
    }

    if (path === 'payments/my-payments' && method === 'GET') {
      const denied = requireUser(user);
      if (denied) return denied;
      const list = state.payments.filter((p) => p.user_id === user.id).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return json({ success: true, data: list });
    }

    if (path === 'payments/admin/all' && method === 'GET') {
      const denied = requireAdmin(admin);
      if (denied) return denied;
      const list = [...state.payments].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((p) => {
        const u = state.users.find((x) => x.id === p.user_id);
        return { ...p, user_name: u?.name || 'Unknown user', user_email: u?.email || '', user_university: u?.university || '' };
      });
      return json({ success: true, data: list });
    }

    if (segments[1] === 'admin-confirm' && segments[2] && method === 'POST') {
      const denied = requireAdmin(admin);
      if (denied) return denied;
      const p = state.payments.find((x) => x.id === segments[2]);
      if (!p) return json({ success: false, error: 'Payment not found.' }, 404);
      if (p.status !== 'pending') return json({ success: false, error: 'Only pending payments can be confirmed.' }, 400);
      const u = state.users.find((x) => x.id === p.user_id);
      if (!u) return json({ success: false, error: 'User not found.' }, 404);
      const plan = getPlan(state, p.billing_cycle);
      const isYearly = p.billing_cycle === 'yearly';
      const now = new Date();
      const expiresAt = new Date(now.getTime() + (isYearly ? 365 : 30) * 86400000);
      u.subscription = {
        plan: 'premium', status: 'active', billing_cycle: isYearly ? 'yearly' : 'monthly',
        amount: plan.amount, currency: 'RWF', payment_method: 'momo', provider: 'mtn_momo',
        phone: p.phone || u.phone || '', transaction_id: `SHR-MOMO-${String(p.momo_reference_id || p.id).slice(0, 8).toUpperCase()}`,
        payment_id: p.id, upgraded_at: now.toISOString(), expires_at: expiresAt.toISOString(),
      };
      p.status = 'succeeded';
      p.completed_at = now.toISOString();
      p.confirmed_by = admin.id;
      await saveState(env, state);
      return json({ success: true, data: { status: 'succeeded', user: publicUser(u) } });
    }

    if (segments[1] === 'admin-reject' && segments[2] && method === 'POST') {
      const denied = requireAdmin(admin);
      if (denied) return denied;
      const input = await readBody(request);
      const p = state.payments.find((x) => x.id === segments[2]);
      if (!p) return json({ success: false, error: 'Payment not found.' }, 404);
      if (p.status === 'succeeded') return json({ success: false, error: 'A confirmed payment cannot be rejected.' }, 400);
      p.status = 'rejected';
      p.rejection_reason = input.reason || 'Payment screenshot could not be verified.';
      p.reviewed_by = admin.id;
      p.reviewed_at = new Date().toISOString();
      await saveState(env, state);
      return json({ success: true, data: { status: p.status, reason: p.rejection_reason } });
    }
  }

  // ===== COMMUNITIES (Admin approval, Private Chat, Edit, Media/Files, Live Group Calls) =====
  if (segments[0] === 'community') {
    if (!segments[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const cat = (url.searchParams.get('category') || '').toLowerCase();
      let list = state.communities.map((c) => {
        const memberCount = state.community_members.filter((cm) => cm.community_id === c.id).length;
        const isMember = user ? isGroupMember(state, c.id, user.id) : false;
        const isAdmin = user ? isGroupAdmin(state, c, user.id) : false;
        const joinStatus = user ? getJoinStatus(state, c.id, user.id) : 'none';
        const pendingRequestsCount = isAdmin ? state.community_join_requests.filter((r) => r.community_id === c.id && r.status === 'pending').length : 0;
        return {
          ...c, member_count: memberCount || c.member_count || 0, is_member: isMember, is_admin: isAdmin,
          join_status: joinStatus, pending_requests_count: pendingRequestsCount, has_active_call: Boolean(getActiveCall(state, c.id)),
        };
      });
      if (search) list = list.filter((c) => `${c.name || ''} ${c.description || ''}`.toLowerCase().includes(search));
      if (cat && cat !== 'all') list = list.filter((c) => (c.category || '').toLowerCase() === cat);
      return json({ success: true, data: list });
    }

    if (!segments[1] && method === 'POST') {
      const denied = requirePremium(user);
      if (denied) return denied;
      const input = await readBody(request);
      if (!input.name || !String(input.name).trim()) return json({ success: false, error: 'Group name is required' }, 400);
      const now = new Date().toISOString();
      const newComm = { id: id(), name: String(input.name).trim(), description: input.description || '', category: input.category || 'General', image: '', creator_id: user.id, member_count: 1, require_approval: true, created_at: now };
      state.communities.unshift(newComm);
      state.community_members.push({ id: id(), community_id: newComm.id, user_id: user.id, role: 'admin', joined_at: now });
      await saveState(env, state);
      return json({ success: true, data: newComm });
    }

    const commId = segments[1];
    const community = state.communities.find((c) => c.id === commId);
    if (!community) return json({ success: false, error: 'Community not found' }, 404);

    if (!segments[2] && method === 'GET') {
      const userId = user?.id || null;
      const isMember = isGroupMember(state, commId, userId);
      const isAdmin = isGroupAdmin(state, community, userId);
      const allMembers = state.community_members.filter((cm) => cm.community_id === commId);
      const creator = state.users.find((u) => u.id === community.creator_id);
      const joinRequests = isAdmin
        ? state.community_join_requests.filter((r) => r.community_id === commId && r.status === 'pending').map((r) => {
            const applicant = state.users.find((u) => u.id === r.user_id);
            return { ...r, name: applicant?.name || 'Student', avatar: applicant?.avatar || '', university: applicant?.university || '', program: applicant?.program || '' };
          })
        : [];
      return json({
        success: true,
        data: {
          ...community, admin_name: creator?.name || 'Group Admin', member_count: allMembers.length,
          members: isMember ? allMembers.map((cm) => formatCommunityMember(state, community, cm)) : [],
          messages: isMember ? state.messages.filter((m) => m.community_id === commId).map((m) => formatCommunityMessage(state, m)) : [],
          join_requests: joinRequests, is_member: isMember, is_admin: isAdmin,
          join_status: getJoinStatus(state, commId, userId), active_call: isMember ? getActiveCall(state, commId) : null,
        },
      });
    }

    if (!segments[2] && method === 'DELETE') {
      const denied = requirePremium(user);
      if (denied) return denied;
      if (community.creator_id !== user.id) return json({ success: false, error: 'Not authorized' }, 403);
      state.communities = state.communities.filter((c) => c.id !== commId);
      state.community_members = state.community_members.filter((m) => m.community_id !== commId);
      state.community_join_requests = state.community_join_requests.filter((r) => r.community_id !== commId);
      state.community_calls = state.community_calls.filter((c) => c.community_id !== commId);
      state.messages = state.messages.filter((m) => m.community_id !== commId);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Community deleted' } });
    }

    const denied = requireUser(user);
    if (denied) return denied;

    if (segments[2] === 'join' && method === 'POST') {
      if (isGroupMember(state, commId, user.id)) return json({ success: false, error: 'Already a member of this group' }, 400);
      if (state.community_join_requests.some((r) => r.community_id === commId && r.user_id === user.id && r.status === 'pending')) {
        return json({ success: false, error: 'Your join request is already pending admin approval' }, 400);
      }
      const input = await readBody(request);
      const now = new Date().toISOString();
      const joinReq = { id: id(), community_id: commId, user_id: user.id, note: String(input.note || input.message || '').trim().slice(0, 300), status: 'pending', created_at: now };
      state.community_join_requests.push(joinReq);
      await saveState(env, state);
      return json({ success: true, data: { ...joinReq, join_status: 'pending', message: 'Join request sent! Waiting for the group admin to confirm.' } });
    }

    if (segments[2] === 'join' && method === 'DELETE') {
      const before = state.community_join_requests.length;
      state.community_join_requests = state.community_join_requests.filter((r) => !(r.community_id === commId && r.user_id === user.id && r.status === 'pending'));
      if (state.community_join_requests.length === before) return json({ success: false, error: 'No pending join request found' }, 404);
      await saveState(env, state);
      return json({ success: true, data: { join_status: 'none', message: 'Join request cancelled' } });
    }

    if (segments[2] === 'requests') {
      if (!isGroupAdmin(state, community, user.id)) return json({ success: false, error: 'Only group admins can manage join requests' }, 403);
      if (!segments[3] && method === 'GET') {
        const reqs = state.community_join_requests.filter((r) => r.community_id === commId && r.status === 'pending').map((r) => {
          const applicant = state.users.find((u) => u.id === r.user_id);
          return { ...r, name: applicant?.name || 'Student', avatar: applicant?.avatar || '', university: applicant?.university || '', program: applicant?.program || '' };
        });
        return json({ success: true, data: reqs });
      }
      const reqItem = state.community_join_requests.find((r) => r.id === segments[3] && r.community_id === commId);
      if (!reqItem) return json({ success: false, error: 'Join request not found' }, 404);
      if (segments[4] === 'approve' && method === 'POST') {
        const now = new Date().toISOString();
        reqItem.status = 'approved';
        reqItem.reviewed_at = now;
        reqItem.reviewed_by = user.id;
        if (!isGroupMember(state, commId, reqItem.user_id)) {
          state.community_members.push({ id: id(), community_id: commId, user_id: reqItem.user_id, role: 'member', joined_at: now });
          const joinedUser = state.users.find((u) => u.id === reqItem.user_id);
          state.messages.push({ id: id(), community_id: commId, user_id: user.id, type: 'system', content: `${joinedUser?.name || 'A student'} joined the group.`, attachments: [], created_at: now });
        }
        community.member_count = state.community_members.filter((m) => m.community_id === commId).length;
        await saveState(env, state);
        return json({ success: true, data: { message: 'Member approved', member_count: community.member_count } });
      }
      if (segments[4] === 'reject' && method === 'POST') {
        reqItem.status = 'rejected';
        reqItem.reviewed_at = new Date().toISOString();
        reqItem.reviewed_by = user.id;
        await saveState(env, state);
        return json({ success: true, data: { message: 'Join request declined' } });
      }
    }

    if (segments[2] === 'members') {
      if (!segments[3] && method === 'GET') {
        if (!isGroupMember(state, commId, user.id)) return json({ success: false, error: 'Join this group to view members.' }, 403);
        return json({ success: true, data: state.community_members.filter((m) => m.community_id === commId).map((m) => formatCommunityMember(state, community, m)) });
      }
      if (segments[3] && segments[4] === 'role' && method === 'PUT') {
        if (community.creator_id !== user.id) return json({ success: false, error: 'Only the group creator can change admin roles' }, 403);
        if (segments[3] === community.creator_id) return json({ success: false, error: 'Group creator role cannot be changed' }, 400);
        const member = state.community_members.find((m) => m.community_id === commId && m.user_id === segments[3]);
        if (!member) return json({ success: false, error: 'Member not found' }, 404);
        const input = await readBody(request);
        member.role = input.role === 'admin' ? 'admin' : 'member';
        await saveState(env, state);
        return json({ success: true, data: formatCommunityMember(state, community, member) });
      }
      if (segments[3] && !segments[4] && method === 'DELETE') {
        if (!isGroupAdmin(state, community, user.id)) return json({ success: false, error: 'Only group admins can remove members' }, 403);
        if (segments[3] === community.creator_id) return json({ success: false, error: 'Cannot remove the group creator' }, 400);
        const idx = state.community_members.findIndex((m) => m.community_id === commId && m.user_id === segments[3]);
        if (idx === -1) return json({ success: false, error: 'Member not found' }, 404);
        state.community_members.splice(idx, 1);
        community.member_count = state.community_members.filter((m) => m.community_id === commId).length;
        await saveState(env, state);
        return json({ success: true, data: { message: 'Member removed' } });
      }
    }

    if (segments[2] === 'leave' && method === 'POST') {
      if (community.creator_id === user.id) return json({ success: false, error: 'Group creators are permanent admins. Delete the group instead if you want to close it.' }, 400);
      const idx = state.community_members.findIndex((m) => m.community_id === commId && m.user_id === user.id);
      if (idx !== -1) state.community_members.splice(idx, 1);
      community.member_count = state.community_members.filter((m) => m.community_id === commId).length;
      await saveState(env, state);
      return json({ success: true, data: { message: 'Left community' } });
    }

    if (segments[2] === 'messages') {
      if (!isGroupMember(state, commId, user.id)) return json({ success: false, error: 'You must join this group before viewing or sending messages.' }, 403);
      if (!segments[3] && method === 'GET') {
        return json({ success: true, data: state.messages.filter((m) => m.community_id === commId).map((m) => formatCommunityMessage(state, m)) });
      }
      if (!segments[3] && method === 'POST') {
        const input = await readBody(request);
        const text = typeof input.content === 'string' ? input.content.trim() : '';
        const atts = Array.isArray(input.attachments) ? input.attachments.filter((a) => a && typeof a.url === 'string') : [];
        if (!text && !atts.length) return json({ success: false, error: 'Message content or attachment is required' }, 400);
        const newMsg = {
          id: id(), community_id: commId, user_id: user.id, content: text,
          attachments: atts.map((a) => ({ url: a.url, kind: a.kind || 'file', name: a.name || 'Attachment', mimetype: a.mimetype || '', size: Number(a.size) || 0 })),
          edited: false, created_at: new Date().toISOString(),
        };
        state.messages.push(newMsg);
        await saveState(env, state);
        return json({ success: true, data: formatCommunityMessage(state, newMsg) });
      }
      const msg = state.messages.find((m) => m.id === segments[3] && m.community_id === commId);
      if (!msg) return json({ success: false, error: 'Message not found' }, 404);
      if (segments[3] && method === 'PUT') {
        if (msg.user_id !== user.id) return json({ success: false, error: 'You can only edit your own messages.' }, 403);
        const input = await readBody(request);
        const text = typeof input.content === 'string' ? input.content.trim() : '';
        if (!text && (!Array.isArray(msg.attachments) || !msg.attachments.length)) return json({ success: false, error: 'Message content cannot be empty.' }, 400);
        msg.content = text;
        msg.edited = true;
        msg.edited_at = new Date().toISOString();
        await saveState(env, state);
        return json({ success: true, data: formatCommunityMessage(state, msg) });
      }
      if (segments[3] && method === 'DELETE') {
        if (msg.user_id !== user.id && !isGroupAdmin(state, community, user.id)) return json({ success: false, error: 'Not authorized to delete this message' }, 403);
        state.messages = state.messages.filter((m) => m.id !== segments[3]);
        await saveState(env, state);
        return json({ success: true, data: { message: 'Message deleted' } });
      }
    }

    if (segments[2] === 'call') {
      if (!isGroupMember(state, commId, user.id)) return json({ success: false, error: 'Members only' }, 403);
      if (!segments[3] && method === 'GET') {
        const call = state.community_calls.find((c) => c.community_id === commId && c.status === 'active');
        if (!call) return json({ success: true, data: { activeCall: null, signals: [] } });
        const nowIso = new Date().toISOString();
        const me = (call.participants || []).find((p) => p.user_id === user.id);
        if (me) me.last_seen = nowIso;
        const mySignals = (call.signals || []).filter((s) => s.to === user.id);
        if (mySignals.length) call.signals = call.signals.filter((s) => s.to !== user.id);
        const activeSnapshot = getActiveCall(state, commId);
        await saveState(env, state);
        return json({ success: true, data: { activeCall: activeSnapshot, signals: mySignals } });
      }
      if (segments[3] === 'start' && method === 'POST') {
        const input = await readBody(request);
        const mode = input.mode === 'video' ? 'video' : 'audio';
        const nowIso = new Date().toISOString();
        let call = state.community_calls.find((c) => c.community_id === commId && c.status === 'active');
        if (!call) {
          call = {
            id: id(), community_id: commId, mode, status: 'active', started_by: user.id, started_by_name: user.name || 'Student',
            started_at: nowIso,
            participants: [{ user_id: user.id, name: user.name || 'Student', avatar: user.avatar || '', muted: Boolean(input.muted), video: mode === 'video' && input.video !== false, joined_at: nowIso, last_seen: nowIso }],
            signals: [],
          };
          state.community_calls.push(call);
          state.messages.push({ id: id(), community_id: commId, user_id: user.id, type: 'system', content: `${user.name || 'A member'} started a group ${mode} call.`, attachments: [], created_at: nowIso });
        } else {
          const ex = call.participants.find((p) => p.user_id === user.id);
          if (ex) { ex.muted = Boolean(input.muted); ex.video = input.video !== undefined ? Boolean(input.video) : mode === 'video'; ex.last_seen = nowIso; }
          else call.participants.push({ user_id: user.id, name: user.name || 'Student', avatar: user.avatar || '', muted: Boolean(input.muted), video: input.video !== undefined ? Boolean(input.video) : mode === 'video', joined_at: nowIso, last_seen: nowIso });
        }
        await saveState(env, state);
        return json({ success: true, data: { ...call, signals: undefined } });
      }
      if (segments[3] === 'signal' && method === 'POST') {
        const call = state.community_calls.find((c) => c.community_id === commId && c.status === 'active');
        if (!call) return json({ success: false, error: 'No active call' }, 404);
        const input = await readBody(request);
        const nowIso = new Date().toISOString();
        const me = call.participants.find((p) => p.user_id === user.id);
        if (me) {
          me.last_seen = nowIso;
          if (input.muted !== undefined) me.muted = Boolean(input.muted);
          if (input.video !== undefined) me.video = Boolean(input.video);
        }
        if (input.to && input.signal) {
          if (!Array.isArray(call.signals)) call.signals = [];
          call.signals.push({ id: id(), from: user.id, to: input.to, signal: input.signal, created_at: nowIso });
        }
        await saveState(env, state);
        return json({ success: true, data: { ok: true } });
      }
      if (segments[3] === 'leave' && method === 'POST') {
        const call = state.community_calls.find((c) => c.community_id === commId && c.status === 'active');
        if (!call) return json({ success: true, data: { ended: true } });
        const input = await readBody(request);
        const endForAll = Boolean(input.endForAll) && (call.started_by === user.id || isGroupAdmin(state, community, user.id));
        call.participants = (call.participants || []).filter((p) => p.user_id !== user.id);
        call.signals = (call.signals || []).filter((s) => s.from !== user.id && s.to !== user.id);
        if (endForAll || call.participants.length === 0) {
          call.status = 'ended';
          call.ended_at = new Date().toISOString();
          call.participants = [];
          call.signals = [];
          const durSec = Math.max(1, Math.round((Date.now() - new Date(call.started_at).getTime()) / 1000));
          const mins = Math.floor(durSec / 60);
          state.messages.push({ id: id(), community_id: commId, user_id: user.id, type: 'system', content: `Group ${call.mode} call ended (${mins > 0 ? `${mins}m ${durSec % 60}s` : `${durSec % 60}s`}).`, attachments: [], created_at: call.ended_at });
        }
        await saveState(env, state);
        return json({ success: true, data: { ended: call.status === 'ended' } });
      }
    }
  }

  return null;
}
