// Cloudflare Pages serves the React app as static files. In production the API
// may live on another origin, so never assume that `/api` is same-origin.
const configuredOrigin = (import.meta.env.VITE_API_ORIGIN || '').trim().replace(/\/$/, '');

export const apiBaseUrl = configuredOrigin ? `${configuredOrigin}/api` : '/api';

// API responses may contain a relative upload path when running locally.
// Convert it to an absolute URL only when the app is configured for a separate
// API origin; data/blob URLs and already absolute URLs are left untouched.
export function apiAssetUrl(url) {
  if (!url || !configuredOrigin || /^(?:https?:|data:|blob:)/i.test(url)) return url;
  return url.startsWith('/') ? `${configuredOrigin}${url}` : url;
}
