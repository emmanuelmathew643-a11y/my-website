// Cloudflare Pages catch-all API handler (`/api/*`) for Student Hub Rwanda.
// Runs natively on Cloudflare Workers with D1 (`DB`) state storage and
// R2 (`MEDIA`) + D1 fallback media storage.

import {
  json,
  loadState,
  resolveAuth,
  requireUser,
  serveMedia,
  uploadMedia,
} from '../../functions-lib/core.js';
import { handleAdminRoute } from '../../functions-lib/admin.js';
import { handlePublicAndStudentRoute } from '../../functions-lib/routes.js';

export async function onRequest(context) {
  const { request, env, params } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        allow: 'GET, POST, PUT, DELETE, OPTIONS',
      },
    });
  }

  if (!env.DB) {
    return json({ success: false, error: 'Database binding (DB) is not configured' }, 503);
  }

  const rawPath = Array.isArray(params.path) ? params.path.join('/') : (params.path || '');
  const path = rawPath.replace(/^\/+|\/+$/g, '');

  try {
    if (path.startsWith('media/')) {
      return await serveMedia(request, env, decodeURIComponent(path.slice(6)));
    }

    if (path === 'health' && request.method === 'GET') {
      return json({
        success: true,
        data: {
          status: 'OK',
          runtime: 'Cloudflare Pages Functions',
          hasD1: Boolean(env.DB),
          hasR2: Boolean(env.MEDIA),
          timestamp: new Date().toISOString(),
        },
      });
    }

    const state = await loadState(env);
    const { user, admin } = await resolveAuth(request, env, state);
    const url = new URL(request.url);
    const segments = path.split('/').filter(Boolean);
    const method = request.method.toUpperCase();

    if (path === 'upload' && method === 'POST') {
      const denied = requireUser(user);
      if (denied) return denied;
      return await uploadMedia(request, env, user.id);
    }

    if (segments[0] === 'admin') {
      return await handleAdminRoute({
        subPath: segments.slice(1).join('/'),
        method,
        request,
        env,
        state,
        url,
        user,
        admin,
      });
    }

    const handled = await handlePublicAndStudentRoute({
      path,
      segments,
      method,
      request,
      env,
      state,
      url,
      user,
      admin,
    });
    if (handled) return handled;

    return json({ success: false, error: 'Endpoint not found' }, 404);
  } catch (err) {
    console.error('[Pages API error]', path, err);
    return json({ success: false, error: err?.message || 'Internal server error' }, 500);
  }
}
