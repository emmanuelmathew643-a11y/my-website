// Admin API routes for Student Hub Rwanda (Cloudflare Pages Functions).
import {
  json, id, readBody, isValidEmail, validatePassword, passwordHash, passwordMatches,
  signToken, verifyToken, stripPassword, requireUser, requireAdmin, logAudit, saveState, uploadMedia,
  issueResetCode, verifyResetCode, clearResetCode, sendResetCodeViaResend,
} from './core.js';

function getMonthKey(dateStr) {
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function lastMonths(count) {
  const months = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

export async function handleAdminRoute({ subPath, method, request, env, state, url, user, admin }) {
  // POST /api/admin/login
  if (subPath === 'login' && method === 'POST') {
    const input = await readBody(request);
    const cleanEmail = String(input.email || '').trim().toLowerCase();
    const cleanPass = String(input.password || '').trim();
    if (!cleanEmail || !cleanPass) return json({ success: false, error: 'Email and password required' }, 400);
    if (!isValidEmail(cleanEmail)) return json({ success: false, error: 'Please enter a valid email address' }, 400);

    const rec = (state.admins || []).find((a) => a.email && a.email.toLowerCase() === cleanEmail);
    if (!rec || !(await passwordMatches(cleanPass, rec.password))) {
      logAudit(state, 'system', 'LOGIN_FAILED', 'admin', `Failed admin login for ${cleanEmail}`);
      await saveState(env, state);
      return json({ success: false, error: 'Invalid admin credentials' }, 401);
    }

    rec.last_login = new Date().toISOString();
    logAudit(state, rec.id, 'LOGIN', 'admin', `Admin ${rec.email} logged in`);
    await saveState(env, state);

    const token = await signToken(env, { id: rec.id, email: rec.email, isAdmin: true }, 28800);
    return json({ success: true, data: { user: stripPassword(rec), token } });
  }

  // POST /api/admin/forgot-password
  if (subPath === 'forgot-password' && method === 'POST') {
    const input = await readBody(request);
    if (!isValidEmail(input.email)) return json({ success: false, error: 'Please enter a valid email address.' }, 400);
    const cleanEmail = String(input.email).trim().toLowerCase();
    const rec = (state.admins || []).find((a) => a.email && a.email.toLowerCase() === cleanEmail);
    if (!rec) return json({ success: false, error: 'No administrator account is registered with that email address.' }, 404);

    const issued = await issueResetCode(env, 'admin', cleanEmail);
    if (!issued.ok) {
      const msg = issued.reason === 'cooldown'
        ? `Please wait ${issued.retryAfterSeconds}s before requesting another code.`
        : 'Too many reset requests. Please try again later.';
      return json({ success: false, error: msg, retry_after: issued.retryAfterSeconds }, 429);
    }

    const mail = await sendResetCodeViaResend(env, cleanEmail, issued.code, issued.expiresInMinutes);
    if (!mail.delivered) {
      await clearResetCode(env, 'admin', cleanEmail);
      return json({
        success: false,
        error: mail.reason === 'not_configured'
          ? 'Email delivery is not configured yet (add RESEND_API_KEY in Cloudflare Pages Secrets).'
          : 'Could not send reset code email. Please try again later.',
      }, 503);
    }

    logAudit(state, 'system', 'PASSWORD_RESET_REQUESTED', 'admin', `Reset code requested for ${cleanEmail}`);
    await saveState(env, state);
    return json({ success: true, data: { sent: true, email: cleanEmail, expires_in_minutes: issued.expiresInMinutes } });
  }

  // POST /api/admin/verify-reset-code
  if (subPath === 'verify-reset-code' && method === 'POST') {
    const input = await readBody(request);
    if (!isValidEmail(input.email) || !input.code) return json({ success: false, error: 'Email and code are required.' }, 400);
    const cleanEmail = String(input.email).trim().toLowerCase();
    const rec = (state.admins || []).find((a) => a.email && a.email.toLowerCase() === cleanEmail);
    if (!rec) return json({ success: false, error: 'No administrator account is registered with that email address.' }, 404);

    const result = await verifyResetCode(env, 'admin', cleanEmail, input.code);
    if (!result.ok) {
      const msg = result.reason === 'too_many_attempts' ? 'Too many incorrect codes. Please request a new one.' : 'That code is incorrect or has expired.';
      return json({ success: false, error: msg, attempts_left: result.attemptsLeft }, 400);
    }

    await clearResetCode(env, 'admin', cleanEmail);
    const reset_token = await signToken(env, { id: rec.id, email: rec.email, purpose: 'password_reset', scope: 'admin' }, 600);
    logAudit(state, rec.id, 'PASSWORD_RESET_VERIFIED', 'admin', `Reset code verified for ${cleanEmail}`);
    await saveState(env, state);
    return json({ success: true, data: { reset_token } });
  }

  // POST /api/admin/reset-password
  if (subPath === 'reset-password' && method === 'POST') {
    const input = await readBody(request);
    if (!input.reset_token || !input.password) return json({ success: false, error: 'Reset token and new password are required.' }, 400);
    const pwErr = validatePassword(input.password);
    if (pwErr) return json({ success: false, error: pwErr }, 400);

    const decoded = await verifyToken(env, input.reset_token);
    if (!decoded || decoded.purpose !== 'password_reset' || decoded.scope !== 'admin') {
      return json({ success: false, error: 'This reset session has expired or is invalid. Please request a new code.' }, 400);
    }

    const rec = (state.admins || []).find((a) => a.id === decoded.id);
    if (!rec) return json({ success: false, error: 'Administrator not found.' }, 404);

    rec.password = await passwordHash(input.password);
    await clearResetCode(env, 'admin', rec.email);
    logAudit(state, rec.id, 'PASSWORD_RESET', 'admin', `Admin password changed for ${rec.email}`);
    await saveState(env, state);
    return json({ success: true, data: { message: 'Password updated successfully. You can now sign in.' } });
  }

  // POST /api/admin/reports (any authenticated student can submit a report)
  if (subPath === 'reports' && method === 'POST') {
    const deniedUser = requireUser(user);
    if (deniedUser) return deniedUser;
    const input = await readBody(request);
    if (!input.item_id || !input.item_type) {
      return json({ success: false, error: 'item_id and item_type are required' }, 400);
    }
    const report = {
      id: id(),
      item_id: input.item_id,
      item_type: input.item_type,
      reason: typeof input.reason === 'string' ? input.reason.slice(0, 500) : '',
      reported_by: user.id,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    state.reports.unshift(report);
    await saveState(env, state);
    return json({ success: true, data: report });
  }

  // Everything else requires a valid admin token
  const denied = requireAdmin(admin);
  if (denied) return denied;

  const seg = subPath.split('/').filter(Boolean);

  if (subPath === 'profile' && method === 'GET') {
    return json({ success: true, data: stripPassword(admin) });
  }

  if (subPath === 'upload' && method === 'POST') {
    return uploadMedia(request, env, admin.id);
  }

  // GET /api/admin/stats
  if (subPath === 'stats' && method === 'GET') {
    const users = state.users || [];
    const houses = state.houses || [];
    const products = state.products || [];
    const communities = state.communities || [];
    const opportunities = state.opportunities || [];
    const applications = state.applications || [];
    const premiumUsers = users.filter((u) => u.subscription?.plan === 'premium');
    const totalRevenue = premiumUsers.reduce((sum, u) => sum + (u.subscription?.billing_cycle === 'yearly' ? 50000 : 5000), 0);
    const months = lastMonths(6);
    const signupMap = Object.fromEntries(months.map((m) => [m, 0]));
    const revenueMap = Object.fromEntries(months.map((m) => [m, 0]));
    users.forEach((u) => {
      const k = getMonthKey(u.created_at);
      if (signupMap[k] !== undefined) signupMap[k]++;
    });
    premiumUsers.forEach((u) => {
      const k = getMonthKey(u.subscription?.upgraded_at || u.created_at);
      const amt = u.subscription?.billing_cycle === 'yearly' ? 50000 : 5000;
      if (revenueMap[k] !== undefined) revenueMap[k] += amt;
    });
    return json({
      success: true,
      data: {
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
        monthlySignups: months.map((m) => ({ month: m, count: signupMap[m] })),
        revenueByMonth: months.map((m) => ({ month: m, amount: revenueMap[m] })),
      },
    });
  }

  // ===== USERS =====
  if (seg[0] === 'users') {
    if (!seg[1] && method === 'GET') {
      let users = (state.users || []).map(stripPassword);
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const plan = url.searchParams.get('plan');
      const status = url.searchParams.get('status');
      const page = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 20);
      if (search) users = users.filter((u) => u.name?.toLowerCase().includes(search) || u.email?.toLowerCase().includes(search) || u.university?.toLowerCase().includes(search));
      if (plan && plan !== 'all') users = users.filter((u) => u.subscription?.plan === plan);
      if (status && status !== 'all') users = users.filter((u) => (u.accountStatus || 'active') === status);
      const total = users.length;
      const sliced = users.slice((page - 1) * limit, page * limit);
      return json({ success: true, data: { users: sliced, total, page, pages: Math.ceil(total / limit) } });
    }
    if (seg[1] === 'create' && method === 'POST') {
      const input = await readBody(request);
      if (!input.name || !input.email) return json({ success: false, error: 'Name and email are required' }, 400);
      if (!isValidEmail(input.email)) return json({ success: false, error: 'Please enter a valid email address' }, 400);
      if (input.password) {
        const pwErr = validatePassword(input.password);
        if (pwErr) return json({ success: false, error: pwErr }, 400);
      }
      const cleanEmail = String(input.email).trim().toLowerCase();
      if (state.users.some((u) => u.email?.toLowerCase() === cleanEmail)) {
        return json({ success: false, error: 'Email already exists' }, 400);
      }
      const newUser = {
        id: id(),
        name: input.name,
        email: cleanEmail,
        password: await passwordHash(input.password || 'Password123'),
        university: input.university || '',
        program: input.program || '',
        year: input.year || 'Y1',
        city: 'Kigali',
        country: 'Rwanda',
        phone: '',
        avatar: '',
        status: 'active',
        accountStatus: 'active',
        verification: { type: null, status: 'unverified' },
        subscription: { plan: 'free', status: 'active' },
        created_at: new Date().toISOString(),
      };
      state.users.push(newUser);
      state.budgets.push({ id: id(), user_id: newUser.id, balance: 0, monthly_budget: 0, currency: 'RWF', updated_at: new Date().toISOString() });
      logAudit(state, admin.id, 'CREATE', 'user', `Created user ${cleanEmail}`);
      await saveState(env, state);
      return json({ success: true, data: stripPassword(newUser) });
    }
    if (seg[1] && !seg[2] && method === 'GET') {
      const u = state.users.find((x) => x.id === seg[1]);
      if (!u) return json({ success: false, error: 'User not found' }, 404);
      const budget = state.budgets.find((b) => b.user_id === u.id);
      return json({
        success: true,
        data: {
          ...stripPassword(u),
          stats: {
            houses: state.houses.filter((h) => h.user_id === u.id).length,
            products: state.products.filter((p) => p.user_id === u.id).length,
            applications: state.applications.filter((a) => a.user_id === u.id).length,
          },
          budget,
        },
      });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const u = state.users.find((x) => x.id === seg[1]);
      if (!u) return json({ success: false, error: 'User not found' }, 404);
      u.accountStatus = input.status;
      logAudit(state, admin.id, 'UPDATE', 'user', `Set user ${u.email} status to ${input.status}`);
      await saveState(env, state);
      return json({ success: true, data: stripPassword(u) });
    }
    if (seg[1] && seg[2] === 'plan' && method === 'PUT') {
      const input = await readBody(request);
      const u = state.users.find((x) => x.id === seg[1]);
      if (!u) return json({ success: false, error: 'User not found' }, 404);
      u.subscription = { ...u.subscription, plan: input.plan, status: 'active', upgraded_at: input.plan === 'premium' ? new Date().toISOString() : null };
      logAudit(state, admin.id, 'UPDATE', 'user', `Changed user ${u.email} plan to ${input.plan}`);
      await saveState(env, state);
      return json({ success: true, data: stripPassword(u) });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      const idx = state.users.findIndex((x) => x.id === seg[1]);
      if (idx === -1) return json({ success: false, error: 'User not found' }, 404);
      const email = state.users[idx].email;
      state.users.splice(idx, 1);
      state.houses = state.houses.filter((h) => h.user_id !== seg[1]);
      state.products = state.products.filter((p) => p.user_id !== seg[1]);
      state.opportunities = state.opportunities.filter((o) => o.user_id !== seg[1]);
      state.favorites = state.favorites.filter((f) => f.user_id !== seg[1]);
      logAudit(state, admin.id, 'DELETE', 'user', `Deleted user ${email}`);
      await saveState(env, state);
      return json({ success: true, data: { message: 'User deleted' } });
    }
  }

  // ===== HOUSING =====
  if (seg[0] === 'housing') {
    if (!seg[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const status = url.searchParams.get('status');
      const page = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 20);
      let houses = state.houses.map((h) => {
        const owner = state.users.find((u) => u.id === h.user_id);
        return { ...h, ownerName: owner?.name || h.owner_name || 'Admin', ownerEmail: owner?.email || h.contact_email || '' };
      });
      if (search) houses = houses.filter((h) => h.title?.toLowerCase().includes(search) || h.location?.toLowerCase().includes(search));
      if (status && status !== 'all') houses = houses.filter((h) => h.status === status);
      const total = houses.length;
      return json({ success: true, data: { houses: houses.slice((page - 1) * limit, page * limit), total, page, pages: Math.ceil(total / limit) } });
    }
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      if (!input.title || !input.description || input.price === undefined || input.price === '' || !input.location) {
        return json({ success: false, error: 'Title, description, price, and location are required' }, 400);
      }
      const parsedVideos = Array.isArray(input.videos) ? input.videos : (typeof input.videos === 'string' && input.videos ? [input.videos] : (input.video_url ? [input.video_url] : []));
      const newHouse = {
        id: id(), user_id: admin.id, owner_name: admin.name || 'Student Hub Admin',
        title: input.title, description: input.description, price: Number(input.price), currency: 'RWF',
        location: input.location, area: input.area || '', rooms: Number(input.rooms) || 1, bathrooms: Number(input.bathrooms) || 1,
        amenities: JSON.stringify(input.amenities || []), images: JSON.stringify(Array.isArray(input.images) ? input.images : []),
        videos: JSON.stringify(parsedVideos), video_url: input.video_url || parsedVideos[0] || '',
        contact_phone: input.contact_phone || '', contact_email: input.contact_email || admin.email || '',
        status: input.status || 'available', type: input.type || 'For Rent', created_by_admin: true, created_at: new Date().toISOString(),
      };
      state.houses.unshift(newHouse);
      logAudit(state, admin.id, 'CREATE', 'housing', `Admin created housing "${input.title}"`);
      await saveState(env, state);
      return json({ success: true, data: newHouse });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const h = state.houses.find((x) => x.id === seg[1]);
      if (!h) return json({ success: false, error: 'Not found' }, 404);
      h.status = input.status;
      await saveState(env, state);
      return json({ success: true, data: h });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.houses = state.houses.filter((h) => h.id !== seg[1]);
      logAudit(state, admin.id, 'DELETE', 'housing', `Deleted house ${seg[1]}`);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== MARKETPLACE =====
  if (seg[0] === 'marketplace') {
    if (!seg[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const category = url.searchParams.get('category');
      const page = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 20);
      let products = state.products.map((p) => {
        const seller = state.users.find((u) => u.id === p.user_id);
        return { ...p, sellerName: seller?.name || p.sellerName || 'Admin' };
      });
      if (search) products = products.filter((p) => p.title?.toLowerCase().includes(search));
      if (category && category !== 'all') products = products.filter((p) => p.category === category);
      const total = products.length;
      return json({ success: true, data: { products: products.slice((page - 1) * limit, page * limit), total, page, pages: Math.ceil(total / limit) } });
    }
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      if (!input.title) return json({ success: false, error: 'Product title is required' }, 400);
      const resolvedImages = Array.isArray(input.images) && input.images.length ? input.images : (input.image ? [input.image] : []);
      const newProduct = {
        id: id(), user_id: admin.id, sellerName: admin.name || 'Student Hub Admin',
        title: String(input.title).trim(), category: input.category || 'Other', price: Number(input.price) || 0,
        currency: 'RWF', condition: input.condition || 'Like New', location: input.location || 'Kigali',
        description: input.description || '', images: JSON.stringify(resolvedImages), image: input.image || resolvedImages[0] || '',
        status: 'available', contact_phone: input.phone || input.contact_phone || '', featured: Boolean(input.featured),
        created_at: new Date().toISOString(),
      };
      state.products.unshift(newProduct);
      logAudit(state, admin.id, 'CREATE', 'marketplace', `Admin created product ${newProduct.title}`);
      await saveState(env, state);
      return json({ success: true, data: newProduct });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const p = state.products.find((x) => x.id === seg[1]);
      if (!p) return json({ success: false, error: 'Not found' }, 404);
      p.status = input.status;
      await saveState(env, state);
      return json({ success: true, data: p });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.products = state.products.filter((p) => p.id !== seg[1]);
      logAudit(state, admin.id, 'DELETE', 'marketplace', `Deleted product ${seg[1]}`);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== SUBSCRIPTIONS & TRANSACTIONS & REFERRALS =====
  if (seg[0] === 'subscriptions') {
    if (!seg[1] && method === 'GET') {
      const premium = state.users.filter((u) => u.subscription?.plan === 'premium').map(stripPassword);
      const totalRevenue = premium.reduce((s, u) => s + (u.subscription?.billing_cycle === 'yearly' ? 50000 : 5000), 0);
      const monthlyCount = premium.filter((u) => u.subscription?.billing_cycle !== 'yearly').length;
      const yearlyCount = premium.filter((u) => u.subscription?.billing_cycle === 'yearly').length;
      return json({ success: true, data: { subscribers: premium, totalRevenue, monthlyCount, yearlyCount, total: premium.length } });
    }
    if (seg[1] && seg[2] === 'extend' && method === 'PUT') {
      const u = state.users.find((x) => x.id === seg[1]);
      if (!u) return json({ success: false, error: 'User not found' }, 404);
      const current = new Date(u.subscription?.expires_at || new Date());
      current.setDate(current.getDate() + 30);
      u.subscription = { ...(u.subscription || {}), plan: 'premium', status: 'active', expires_at: current.toISOString() };
      await saveState(env, state);
      return json({ success: true, data: stripPassword(u) });
    }
    if (seg[1] && seg[2] === 'cancel' && method === 'PUT') {
      const u = state.users.find((x) => x.id === seg[1]);
      if (!u) return json({ success: false, error: 'User not found' }, 404);
      u.subscription = { plan: 'free', status: 'active' };
      logAudit(state, admin.id, 'UPDATE', 'subscription', `Cancelled premium for ${u.email}`);
      await saveState(env, state);
      return json({ success: true, data: stripPassword(u) });
    }
  }

  if (subPath === 'referrals' && method === 'GET') {
    const referrals = (state.referrals || []).map((r) => {
      const referrer = state.users.find((u) => u.id === r.referrer_id);
      const referred = state.users.find((u) => u.id === r.referred_user_id);
      const subRefs = (state.referrals || []).filter((sub) => sub.referrer_id === r.referred_user_id);
      const activeMs = referred ? Date.now() - new Date(referred.created_at).getTime() : 0;
      const usedOneDay = activeMs >= 86400000 || Boolean(referred?.simulated_1_day_active) || Boolean(r.simulated_1_day_active);
      return {
        id: r.id, code: r.code, referrerName: referrer?.name || 'Unknown Referrer', referrerEmail: referrer?.email || '',
        referredName: referred?.name || 'Unknown Student', referredEmail: referred?.email || '', status: r.status,
        joined_at: r.created_at, reward_days: r.reward_days || 3, rewarded_at: r.rewarded_at || null,
        criteria: { account_created: Boolean(referred), used_one_day: usedOneDay, has_referred_another: subRefs.length >= 1, sub_referrals_count: subRefs.length },
      };
    });
    const qualifiedCount = referrals.filter((r) => r.status === 'qualified').length;
    return json({ success: true, data: { referrals, total: referrals.length, qualifiedCount, pendingCount: referrals.length - qualifiedCount, totalFreeDays: qualifiedCount * 3 } });
  }

  if (subPath === 'transactions' && method === 'GET') {
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const methodFilter = url.searchParams.get('method');
    const page = Number(url.searchParams.get('page') || 1);
    const limit = Number(url.searchParams.get('limit') || 20);
    let txns = state.users.filter((u) => u.subscription?.transaction_id).map((u) => ({
      userId: u.id, userName: u.name, userEmail: u.email, transactionId: u.subscription.transaction_id,
      amount: u.subscription.amount || (u.subscription.billing_cycle === 'yearly' ? 50000 : 5000), currency: 'RWF',
      paymentMethod: u.subscription.payment_method || 'momo', billing_cycle: u.subscription.billing_cycle,
      upgraded_at: u.subscription.upgraded_at, expires_at: u.subscription.expires_at, status: 'success',
    }));
    if (search) txns = txns.filter((t) => t.userName?.toLowerCase().includes(search) || t.transactionId?.toLowerCase().includes(search));
    if (methodFilter && methodFilter !== 'all') txns = txns.filter((t) => t.paymentMethod === methodFilter);
    const total = txns.length;
    const totalRevenue = state.users.filter((u) => u.subscription?.plan === 'premium').reduce((s, u) => s + (Number(u.subscription?.amount) || (u.subscription?.billing_cycle === 'yearly' ? 50000 : 5000)), 0);
    return json({ success: true, data: { transactions: txns.slice((page - 1) * limit, page * limit), total, totalRevenue, page, pages: Math.ceil(total / limit) } });
  }

  // ===== OPPORTUNITIES =====
  if (seg[0] === 'opportunities') {
    if (!seg[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const type = url.searchParams.get('type');
      const page = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 20);
      let opps = state.opportunities.map((o) => {
        const poster = state.users.find((u) => u.id === o.user_id);
        return { ...o, posterName: poster?.name || 'Admin', applicationsCount: state.applications.filter((a) => a.opportunity_id === o.id).length };
      });
      if (search) opps = opps.filter((o) => o.title?.toLowerCase().includes(search) || o.company?.toLowerCase().includes(search));
      if (type && type !== 'all') opps = opps.filter((o) => o.type === type);
      const total = opps.length;
      return json({ success: true, data: { opportunities: opps.slice((page - 1) * limit, page * limit), total, page, pages: Math.ceil(total / limit) } });
    }
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      if (!input.title) return json({ success: false, error: 'Opportunity title is required' }, 400);
      const newOpp = {
        id: id(), user_id: admin.id, title: String(input.title).trim(), company: String(input.company || 'Student Hub Partner').trim(),
        type: input.type || 'Internship', location: input.location || 'Kigali, Rwanda', category: input.category || 'General',
        description: input.description || '', requirements: Array.isArray(input.requirements) ? input.requirements : (input.requirements ? [input.requirements] : []),
        deadline: input.deadline || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        external_url: input.link || input.apply_url || '', link: input.link || input.apply_url || '',
        status: 'active', featured: Boolean(input.featured), created_at: new Date().toISOString(),
      };
      state.opportunities.unshift(newOpp);
      logAudit(state, admin.id, 'CREATE', 'opportunities', `Admin created opportunity ${newOpp.title}`);
      await saveState(env, state);
      return json({ success: true, data: newOpp });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const o = state.opportunities.find((x) => x.id === seg[1]);
      if (!o) return json({ success: false, error: 'Not found' }, 404);
      o.status = input.status;
      await saveState(env, state);
      return json({ success: true, data: o });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.opportunities = state.opportunities.filter((o) => o.id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== SERVICES =====
  if (seg[0] === 'services') {
    if (!seg[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      let services = state.services.map((s) => {
        const provider = state.users.find((u) => u.id === s.user_id);
        return { ...s, providerName: provider?.name || s.provider_name || 'Unknown' };
      });
      if (search) services = services.filter((s) => s.title?.toLowerCase().includes(search));
      const providerMap = {};
      state.services.forEach((s) => {
        const provider = state.users.find((u) => u.id === s.user_id);
        const name = provider?.name || s.provider_name || 'Unknown Provider';
        const key = name.toLowerCase();
        if (!providerMap[key]) {
          providerMap[key] = {
            id: s.user_id || name, name, categories: [], listings: 0,
            contact: provider?.phone || s.contact_phone || '', email: provider?.email || s.contact_email || '',
            verified: Boolean(provider?.verification?.type),
          };
        }
        if (s.category && !providerMap[key].categories.includes(s.category)) providerMap[key].categories.push(s.category);
        providerMap[key].listings += 1;
      });
      const providers = Object.values(providerMap).sort((a, b) => b.listings - a.listings);
      return json({ success: true, data: { services, total: services.length, providers, providersTotal: providers.length } });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const s = state.services.find((x) => x.id === seg[1]);
      if (!s) return json({ success: false, error: 'Not found' }, 404);
      s.status = input.status;
      await saveState(env, state);
      return json({ success: true, data: s });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.services = state.services.filter((s) => s.id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== COMMUNITIES =====
  if (seg[0] === 'communities') {
    if (!seg[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      let communities = state.communities.map((c) => {
        const creator = state.users.find((u) => u.id === c.creator_id);
        const memberCount = state.community_members.filter((m) => m.community_id === c.id).length;
        return { ...c, creatorName: creator?.name || 'Unknown', memberCount };
      });
      if (search) communities = communities.filter((c) => c.name?.toLowerCase().includes(search));
      return json({ success: true, data: { communities, total: communities.length } });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const c = state.communities.find((x) => x.id === seg[1]);
      if (!c) return json({ success: false, error: 'Not found' }, 404);
      c.status = input.status;
      await saveState(env, state);
      return json({ success: true, data: c });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.communities = state.communities.filter((c) => c.id !== seg[1]);
      state.community_members = state.community_members.filter((m) => m.community_id !== seg[1]);
      state.community_join_requests = state.community_join_requests.filter((r) => r.community_id !== seg[1]);
      state.community_calls = state.community_calls.filter((c) => c.community_id !== seg[1]);
      state.messages = state.messages.filter((m) => m.community_id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  if (subPath === 'community-content' && method === 'GET') {
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const userName = (uid) => state.users.find((u) => u.id === uid)?.name || 'Unknown Student';
    const commName = (cid) => state.communities.find((c) => c.id === cid)?.name || 'Unknown Community';
    let posts = state.messages.filter((m) => !m.parent_id).map((m) => ({
      id: m.id, groupName: commName(m.community_id), author: userName(m.user_id),
      content: m.content || (Array.isArray(m.attachments) && m.attachments.length ? `[${m.attachments.length} attachment(s)]` : ''),
      date: (m.created_at || '').slice(0, 10), createdAt: m.created_at,
    })).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    let comments = state.messages.filter((m) => m.parent_id).map((m) => {
      const parent = state.messages.find((x) => x.id === m.parent_id);
      return { id: m.id, postTitle: (parent?.content || '').slice(0, 60), author: userName(m.user_id), content: m.content, date: (m.created_at || '').slice(0, 10), createdAt: m.created_at };
    });
    const flagged = state.reports.filter((r) => r.status === 'pending' && String(r.item_type || '').toLowerCase().includes('communit')).map((r) => ({
      id: r.id, type: 'Post', group: r.item_title || 'Community', author: r.reported_by || 'Reported user',
      content: r.reason || '', flagReason: r.reason || 'Reported by student', flaggedBy: 'Student Report', date: (r.created_at || '').slice(0, 10),
    }));
    if (search) {
      posts = posts.filter((p) => p.content?.toLowerCase().includes(search) || p.groupName?.toLowerCase().includes(search) || p.author?.toLowerCase().includes(search));
      comments = comments.filter((c) => c.content?.toLowerCase().includes(search) || c.author?.toLowerCase().includes(search));
    }
    return json({ success: true, data: { posts, comments, flagged, total: posts.length } });
  }

  if (seg[0] === 'community-messages' && seg[1] && method === 'DELETE') {
    state.messages = state.messages.filter((m) => m.id !== seg[1] && m.parent_id !== seg[1]);
    logAudit(state, admin.id, 'DELETE', 'community', `Deleted community message ${seg[1]}`);
    await saveState(env, state);
    return json({ success: true, data: { message: 'Deleted' } });
  }

  // ===== REPORTS =====
  if (seg[0] === 'reports') {
    if (!seg[1] && method === 'GET') {
      const status = url.searchParams.get('status');
      const type = url.searchParams.get('type');
      let reports = state.reports.map((r) => {
        const col = String(r.item_type || '').toLowerCase();
        let item = null;
        if (col.includes('hous')) item = state.houses.find((h) => h.id === r.item_id);
        else if (col.includes('product') || col.includes('market')) item = state.products.find((p) => p.id === r.item_id);
        else if (col.includes('opportun')) item = state.opportunities.find((o) => o.id === r.item_id);
        else if (col.includes('communit')) item = state.communities.find((c) => c.id === r.item_id);
        else if (col.includes('serv')) item = state.services.find((s) => s.id === r.item_id);
        const reporter = state.users.find((u) => u.id === r.reported_by || u.email === r.reported_by);
        const owner = item ? state.users.find((u) => u.id === item.user_id) : null;
        return {
          ...r, itemTitle: item?.title || item?.name || r.item_id, itemOwner: owner?.name || '',
          itemLocation: item?.location || '', reportedByName: reporter?.name || r.reported_by || 'Student User',
        };
      });
      if (status && status !== 'all') reports = reports.filter((r) => r.status === status);
      if (type && type !== 'all') reports = reports.filter((r) => String(r.item_type || '').toLowerCase().includes(type.toLowerCase()));
      const pending = state.reports.filter((r) => r.status === 'pending').length;
      return json({ success: true, data: { reports, total: reports.length, pending } });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const r = state.reports.find((x) => x.id === seg[1]);
      if (!r) return json({ success: false, error: 'Not found' }, 404);
      r.status = input.status;
      r.action_note = input.action_note || '';
      r.resolved_at = new Date().toISOString();
      await saveState(env, state);
      return json({ success: true, data: r });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.reports = state.reports.filter((r) => r.id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== ANALYTICS =====
  if (subPath === 'analytics' && method === 'GET') {
    const users = state.users || [];
    const months12 = lastMonths(12);
    const growthMap = Object.fromEntries(months12.map((m) => [m, 0]));
    const revMap = Object.fromEntries(months12.map((m) => [m, 0]));
    users.forEach((u) => { const k = getMonthKey(u.created_at); if (growthMap[k] !== undefined) growthMap[k]++; });
    const premium = users.filter((u) => u.subscription?.plan === 'premium');
    premium.forEach((u) => { const k = getMonthKey(u.subscription?.upgraded_at || u.created_at); if (revMap[k] !== undefined) revMap[k] += u.subscription?.billing_cycle === 'yearly' ? 50000 : 5000; });
    const uniMap = {};
    users.forEach((u) => { if (u.university) uniMap[u.university] = (uniMap[u.university] || 0) + 1; });
    const topUniversities = Object.entries(uniMap).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count }));
    return json({
      success: true,
      data: {
        userGrowth: months12.map((m) => ({ month: m, count: growthMap[m] })),
        revenueGrowth: months12.map((m) => ({ month: m, amount: revMap[m] })),
        contentByType: { housing: state.houses.length, products: state.products.length, communities: state.communities.length, opportunities: state.opportunities.length },
        topUniversities,
        subscriptionSplit: { free: users.length - premium.length, premium: premium.length },
        paymentMethodSplit: { momo: premium.length, card: 0 },
        planSplit: { monthly: premium.filter((u) => u.subscription?.billing_cycle !== 'yearly').length, yearly: premium.filter((u) => u.subscription?.billing_cycle === 'yearly').length },
      },
    });
  }

  // ===== NOTIFICATIONS =====
  if (seg[0] === 'notifications') {
    if (!seg[1] && method === 'GET') {
      const notifs = [...state.admin_notifications].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return json({ success: true, data: { notifications: notifs, unread: notifs.filter((n) => !n.read).length } });
    }
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      if (!input.title || !input.message) return json({ success: false, error: 'Title and message are required' }, 400);
      const now = new Date().toISOString();
      const notifId = id();
      const notif = { id: notifId, title: input.title, message: input.message, type: input.type || 'info', target: input.target || 'all', read: false, created_at: now };
      state.admin_notifications.unshift(notif);
      state.announcements.unshift({
        id: notifId, title: input.title, content: input.message, target: input.target || 'all',
        priority: input.type === 'error' || input.type === 'warning' ? 'high' : 'normal',
        type: 'general', status: 'published', published_at: now, created_at: now,
      });
      logAudit(state, admin.id, 'CREATE', 'notifications', `Admin broadcast notification: ${input.title}`);
      await saveState(env, state);
      return json({ success: true, data: notif });
    }
    if (seg[1] === 'read-all' && method === 'PUT') {
      state.admin_notifications.forEach((n) => { n.read = true; });
      await saveState(env, state);
      return json({ success: true, data: { message: 'All marked as read' } });
    }
    if (seg[1] && seg[2] === 'read' && method === 'PUT') {
      const n = state.admin_notifications.find((x) => x.id === seg[1]);
      if (n) n.read = true;
      await saveState(env, state);
      return json({ success: true, data: { message: 'Marked as read' } });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.admin_notifications = state.admin_notifications.filter((n) => n.id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Deleted' } });
    }
  }

  // ===== AUDIT LOGS & SETTINGS =====
  if (subPath === 'audit-logs' && method === 'GET') {
    const action = (url.searchParams.get('action') || '').toLowerCase();
    const adminId = url.searchParams.get('admin_id');
    let logs = [...state.audit_logs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 200);
    if (action) logs = logs.filter((l) => l.action?.toLowerCase().includes(action));
    if (adminId) logs = logs.filter((l) => l.admin_id === adminId);
    return json({ success: true, data: logs });
  }

  if (subPath === 'settings' && method === 'GET') return json({ success: true, data: state.platform_settings || {} });
  if (subPath === 'settings' && method === 'PUT') {
    const input = await readBody(request);
    state.platform_settings = { ...state.platform_settings, ...input };
    logAudit(state, admin.id, 'UPDATE', 'settings', 'Updated platform settings');
    await saveState(env, state);
    return json({ success: true, data: state.platform_settings });
  }

  // ===== ADMINS =====
  if (seg[0] === 'admins') {
    if (!seg[1] && method === 'GET') return json({ success: true, data: state.admins.map(stripPassword) });
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      if (!input.name || !input.email) return json({ success: false, error: 'Name and email are required' }, 400);
      if (!isValidEmail(input.email)) return json({ success: false, error: 'Please enter a valid email address' }, 400);
      const pwErr = validatePassword(input.password);
      if (pwErr) return json({ success: false, error: pwErr }, 400);
      const cleanEmail = String(input.email).trim().toLowerCase();
      if (state.admins.some((a) => a.email?.toLowerCase() === cleanEmail)) return json({ success: false, error: 'Admin email already exists' }, 400);
      const newAdmin = { id: id(), name: input.name, email: cleanEmail, password: await passwordHash(input.password), role: input.role || 'moderator', created_at: new Date().toISOString(), last_login: null };
      state.admins.push(newAdmin);
      logAudit(state, admin.id, 'CREATE', 'admin', `Created admin ${cleanEmail}`);
      await saveState(env, state);
      return json({ success: true, data: stripPassword(newAdmin) });
    }
    if (seg[1] && seg[2] === 'role' && method === 'PUT') {
      const input = await readBody(request);
      const target = state.admins.find((a) => a.id === seg[1]);
      if (!target) return json({ success: false, error: 'Admin not found' }, 404);
      target.role = input.role;
      await saveState(env, state);
      return json({ success: true, data: stripPassword(target) });
    }
    if (seg[1] && seg[2] === 'password' && method === 'PUT') {
      const input = await readBody(request);
      const target = state.admins.find((a) => a.id === seg[1]);
      if (!target) return json({ success: false, error: 'Admin not found' }, 404);
      if (admin.role !== 'super_admin' && target.id !== admin.id) {
        return json({ success: false, error: 'Only super admins can change another administrator password.' }, 403);
      }
      const pwErr = validatePassword(input.password);
      if (pwErr) return json({ success: false, error: pwErr }, 400);
      target.password = await passwordHash(input.password);
      logAudit(state, admin.id, 'UPDATE', 'admin', `Updated password for admin ${target.email}`);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Admin password updated' } });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      const superAdmins = state.admins.filter((a) => a.role === 'super_admin');
      const target = state.admins.find((a) => a.id === seg[1]);
      if (target?.role === 'super_admin' && superAdmins.length <= 1) return json({ success: false, error: 'Cannot delete the last super admin' }, 400);
      state.admins = state.admins.filter((a) => a.id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Admin deleted' } });
    }
  }

  // ===== EVENTS =====
  if (seg[0] === 'events') {
    if (!seg[1] && method === 'GET') {
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const status = url.searchParams.get('status');
      let events = [...state.events];
      if (search) events = events.filter((e) => e.title?.toLowerCase().includes(search) || e.location?.toLowerCase().includes(search));
      if (status && status !== 'all') events = events.filter((e) => e.status === status);
      return json({ success: true, data: { events, total: events.length } });
    }
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      if (!input.title || !input.date) return json({ success: false, error: 'Title and date required' }, 400);
      const newEvent = {
        id: id(), title: input.title, description: input.description || '', category: input.category || 'General',
        date: input.date, time: input.time || '10:00 AM', location: input.location || 'Kigali',
        organizer: input.organizer || 'Student Hub Rwanda', capacity: Number(input.capacity) || 100,
        registered_count: 0, registrations: [], status: input.status || 'published', created_at: new Date().toISOString(),
      };
      state.events.unshift(newEvent);
      logAudit(state, admin.id, 'CREATE', 'events', `Created event ${input.title}`);
      await saveState(env, state);
      return json({ success: true, data: newEvent });
    }
    if (seg[1] && seg[2] === 'status' && method === 'PUT') {
      const input = await readBody(request);
      const e = state.events.find((x) => x.id === seg[1]);
      if (!e) return json({ success: false, error: 'Event not found' }, 404);
      e.status = input.status;
      await saveState(env, state);
      return json({ success: true, data: e });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.events = state.events.filter((e) => e.id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Event deleted' } });
    }
  }

  // ===== ANNOUNCEMENTS =====
  if (seg[0] === 'announcements') {
    if (!seg[1] && method === 'GET') return json({ success: true, data: { announcements: state.announcements, total: state.announcements.length } });
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      if (!input.title || !input.content) return json({ success: false, error: 'Title and content required' }, 400);
      const now = new Date().toISOString();
      const newAnn = { id: id(), title: input.title, content: input.content, target: input.target || 'all', priority: input.priority || 'normal', type: input.type || 'general', status: 'published', published_at: now, created_at: now };
      state.announcements.unshift(newAnn);
      logAudit(state, admin.id, 'CREATE', 'announcements', `Created announcement ${input.title}`);
      await saveState(env, state);
      return json({ success: true, data: newAnn });
    }
    if (seg[1] && !seg[2] && method === 'DELETE') {
      state.announcements = state.announcements.filter((a) => a.id !== seg[1]);
      await saveState(env, state);
      return json({ success: true, data: { message: 'Announcement deleted' } });
    }
  }

  // ===== OVERVIEW TASKS =====
  if (subPath === 'overview-tasks' && method === 'GET') {
    const pendingReports = state.reports.filter((r) => r.status === 'pending').length;
    const pendingPayments = state.payments.filter((p) => ['pending', 'pending_manual', 'processing'].includes(p.status)).length;
    const pendingHousing = state.houses.filter((h) => h.status === 'pending').length;
    const pendingOpportunities = state.opportunities.filter((o) => o.status === 'pending').length;
    const pendingVerifications = state.verification_requests.filter((r) => r.status === 'pending').length;
    const weekAgo = Date.now() - 7 * 86400000;
    const newUsersThisWeek = state.users.filter((u) => new Date(u.created_at).getTime() >= weekAgo).length;
    const verifiedUsers = state.users.filter((u) => u.verification?.status === 'verified').length;
    const verificationRate = state.users.length ? Math.round((verifiedUsers / state.users.length) * 100) : 0;
    const tasks = [
      { id: 'reports', label: 'Flagged items awaiting review', count: pendingReports, tone: 'red', link: '/admin/reports' },
      { id: 'payments', label: 'Payments awaiting confirmation', count: pendingPayments, tone: 'amber', link: '/admin/payments' },
      { id: 'housing', label: 'Housing listings pending approval', count: pendingHousing, tone: 'blue', link: '/admin/housing' },
      { id: 'opportunities', label: 'Opportunities pending review', count: pendingOpportunities, tone: 'purple', link: '/admin/opportunities' },
      { id: 'verifications', label: 'Verification requests to review', count: pendingVerifications, tone: 'blue', link: '/admin/verifications' },
      { id: 'community', label: 'Communities to moderate', count: state.communities.length, tone: 'cyan', link: '/admin/communities' },
    ].filter((t) => t.count > 0);
    return json({ success: true, data: { tasks, pendingReports, pendingPayments, pendingHousing, pendingOpportunities, pendingVerifications, newUsersThisWeek, verificationRate, totalUsers: state.users.length } });
  }

  // ===== VERIFICATION REQUESTS =====
  if (seg[0] === 'verification-requests') {
    if (!seg[1] && method === 'GET') {
      const status = url.searchParams.get('status') || 'all';
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const all = state.verification_requests;
      let list = [...all];
      if (status !== 'all') list = list.filter((r) => r.status === status);
      if (search) list = list.filter((r) => (r.user_name || '').toLowerCase().includes(search) || (r.user_email || '').toLowerCase().includes(search));
      list.sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));
      return json({
        success: true,
        data: {
          requests: list, total: list.length,
          counts: {
            pending: all.filter((r) => r.status === 'pending').length,
            approved: all.filter((r) => r.status === 'approved').length,
            rejected: all.filter((r) => r.status === 'rejected').length,
          },
        },
      });
    }
    if (seg[1] && method === 'PUT') {
      const input = await readBody(request);
      if (!['approve', 'reject'].includes(input.action)) return json({ success: false, error: "Action must be 'approve' or 'reject'." }, 400);
      const reqItem = state.verification_requests.find((r) => r.id === seg[1]);
      if (!reqItem) return json({ success: false, error: 'Request not found' }, 404);
      if (reqItem.status !== 'pending') return json({ success: false, error: 'This request has already been reviewed.' }, 400);
      const now = new Date().toISOString();
      if (input.action === 'approve') {
        reqItem.status = 'approved';
        reqItem.reviewed_at = now;
        reqItem.reviewed_by = admin.id;
        reqItem.rejection_reason = '';
        const u = state.users.find((x) => x.id === reqItem.user_id);
        if (u) {
          u.verification = { type: reqItem.type, status: 'verified', verified_at: now, verified_by: admin.id, document_count: (reqItem.documents || []).length };
        }
      } else {
        reqItem.status = 'rejected';
        reqItem.reviewed_at = now;
        reqItem.reviewed_by = admin.id;
        reqItem.rejection_reason = input.reason || 'The submitted documents could not be verified.';
      }
      await saveState(env, state);
      return json({ success: true, data: reqItem });
    }
  }

  // ===== ORGANIZATIONS & CATEGORIES & BUDGETING =====
  if (subPath === 'organizations' && method === 'GET') {
    const verifiedList = state.platform_settings?.verifiedOrganizations || [];
    const map = {};
    state.opportunities.forEach((o) => {
      const name = o.company || 'Unknown';
      if (!map[name]) map[name] = { name, opportunities: 0, applications: 0, types: new Set(), latest: o.created_at };
      map[name].opportunities += 1;
      map[name].applications += state.applications.filter((a) => a.opportunity_id === o.id).length;
      if (o.type) map[name].types.add(o.type);
      if (o.created_at && o.created_at > (map[name].latest || '')) map[name].latest = o.created_at;
    });
    const organizations = Object.values(map).map((org) => ({
      name: org.name, opportunities: org.opportunities, applications: org.applications,
      types: Array.from(org.types), latest: org.latest,
      verified: verifiedList.map((v) => String(v).toLowerCase()).includes(org.name.toLowerCase()),
    })).sort((a, b) => b.opportunities - a.opportunities);
    return json({ success: true, data: { organizations, total: organizations.length } });
  }

  if (subPath === 'organizations/verify' && method === 'PUT') {
    const input = await readBody(request);
    if (!input.name) return json({ success: false, error: 'Organization name required' }, 400);
    let list = state.platform_settings.verifiedOrganizations || [];
    const matches = (x) => String(x).toLowerCase() === String(input.name).toLowerCase();
    list = input.verified ? (list.some(matches) ? list : [...list, input.name]) : list.filter((x) => !matches(x));
    state.platform_settings.verifiedOrganizations = list;
    await saveState(env, state);
    return json({ success: true, data: { name: input.name, verified: Boolean(input.verified) } });
  }

  if (seg[0] === 'categories') {
    if (!seg[1] && method === 'GET') {
      const counts = {};
      state.products.forEach((p) => { if (p.category) counts[p.category] = (counts[p.category] || 0) + 1; });
      const extra = state.platform_settings?.marketplaceCategories || [];
      const categories = Array.from(new Set([...Object.keys(counts), ...extra]))
        .map((name) => ({ name, listings: counts[name] || 0 }))
        .sort((a, b) => b.listings - a.listings);
      return json({ success: true, data: { categories, total: categories.length } });
    }
    if (!seg[1] && method === 'POST') {
      const input = await readBody(request);
      const name = String(input.name || '').trim();
      if (!name) return json({ success: false, error: 'Category name required' }, 400);
      const list = state.platform_settings.marketplaceCategories || [];
      if (list.some((c) => String(c).toLowerCase() === name.toLowerCase())) return json({ success: false, error: 'Category already exists' }, 400);
      state.platform_settings.marketplaceCategories = [...list, name];
      await saveState(env, state);
      return json({ success: true, data: { name, listings: 0 } });
    }
    if (seg[1] && method === 'DELETE') {
      const name = decodeURIComponent(seg[1]);
      if (state.products.some((p) => p.category && p.category.toLowerCase() === name.toLowerCase())) {
        return json({ success: false, error: 'Cannot delete a category that still has listings' }, 400);
      }
      state.platform_settings.marketplaceCategories = (state.platform_settings.marketplaceCategories || []).filter((c) => String(c).toLowerCase() !== name.toLowerCase());
      await saveState(env, state);
      return json({ success: true, data: { message: 'Category deleted' } });
    }
  }

  if (seg[0] === 'budgeting') {
    if (!seg[1] && method === 'GET') {
      const configured = (state.platform_settings?.budgetCategories || []).map((c) => (typeof c === 'string' ? { name: c, icon: '🏷️' } : c));
      const map = {};
      configured.forEach((c) => { map[String(c.name).toLowerCase()] = { name: c.name, icon: c.icon || '🏷️', count: 0, totalAmount: 0 }; });
      state.expenses.forEach((e) => {
        const name = e.category || 'Other';
        const key = name.toLowerCase();
        if (!map[key]) map[key] = { name, icon: '🏷️', count: 0, totalAmount: 0 };
        map[key].count += 1;
        map[key].totalAmount += Number(e.amount) || 0;
      });
      const categories = Object.values(map).map((c) => ({ id: c.name, ...c })).sort((a, b) => b.totalAmount - a.totalAmount);
      const totalTrackedExpense = state.expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const distinctUsers = new Set(state.expenses.map((e) => e.user_id)).size;
      const activeBudgeters = new Set([...state.budgets.map((b) => b.user_id), ...state.expenses.map((e) => e.user_id)]).size;
      return json({
        success: true,
        data: { categories, totalTrackedExpense, avgStudentExpense: distinctUsers ? Math.round(totalTrackedExpense / distinctUsers) : 0, activeBudgeters, totalExpenses: state.expenses.length, currency: state.platform_settings?.currency || 'RWF' },
      });
    }
    if (seg[1] === 'categories' && !seg[2] && method === 'POST') {
      const input = await readBody(request);
      const name = String(input.name || '').trim();
      if (!name) return json({ success: false, error: 'Category name required' }, 400);
      const list = state.platform_settings.budgetCategories || [];
      if (list.some((c) => String(typeof c === 'string' ? c : c.name).toLowerCase() === name.toLowerCase())) {
        return json({ success: false, error: 'Category already exists' }, 400);
      }
      state.platform_settings.budgetCategories = [...list, { name, icon: input.icon || '🏷️' }];
      await saveState(env, state);
      return json({ success: true, data: { name, icon: input.icon || '🏷️' } });
    }
    if (seg[1] === 'categories' && seg[2] && method === 'DELETE') {
      const name = decodeURIComponent(seg[2]);
      if (state.expenses.some((e) => e.category && String(e.category).toLowerCase() === name.toLowerCase())) {
        return json({ success: false, error: 'Cannot delete a category that is used by existing expenses' }, 400);
      }
      state.platform_settings.budgetCategories = (state.platform_settings.budgetCategories || []).filter((c) => String(typeof c === 'string' ? c : c.name).toLowerCase() !== name.toLowerCase());
      await saveState(env, state);
      return json({ success: true, data: { message: 'Category deleted' } });
    }
  }

  return json({ success: false, error: 'Admin endpoint not found' }, 404);
}
