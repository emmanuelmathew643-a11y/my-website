import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

let gsiScriptPromise = null;

function loadGoogleGsiScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser window'));
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('google-gsi-client');
    if (existing) {
      if (window.google?.accounts?.id) {
        resolve(window.google);
        return;
      }
      existing.addEventListener('load', () => resolve(window.google));
      existing.addEventListener('error', () => {
        gsiScriptPromise = null;
        reject(new Error('Could not load Google Sign-In script'));
      });
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Could not load Google Sign-In script'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

function isPrivateLanHost(hostname) {
  if (!hostname) return false;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (hostname === '127.0.0.1' && typeof window !== 'undefined' && window.location.protocol !== 'https:') {
    return false;
  }
  return false;
}

/**
 * GoogleSignInButton
 *
 * Uses Google Identity Services' official Sign In With Google button
 * (`google.accounts.id.renderButton`) with `itp_support: true` and FedCM so it
 * works reliably on mobile Safari, Android Chrome, and desktop browsers without
 * raw `window.open` popup blockers failing. Falls back cleanly to OAuth2 popup
 * flow or a helpful notice when running over a local LAN IP.
 */
export default function GoogleSignInButton({ label = 'Continue with Google', mode = 'signin' }) {
  const { loginWithGoogle } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [scriptState, setScriptState] = useState('idle'); // 'idle' | 'ready' | 'error'
  const [renderedOfficial, setRenderedOfficial] = useState(false);

  const buttonContainerRef = useRef(null);
  const popupTimeoutRef = useRef(null);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const googleConfigured = Boolean(clientId) && clientId !== 'YOUR_GOOGLE_CLIENT_ID_HERE';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isLanIp = isPrivateLanHost(hostname);

  const handleCredentialCallback = useCallback(
    async (response) => {
      if (!response?.credential) {
        setError('Google sign-in was cancelled or returned no credential.');
        return;
      }
      setLoading(true);
      setError('');
      try {
        await loginWithGoogle({ id_token: response.credential });
        navigate('/');
      } catch (err) {
        setError(err.message || 'Failed to verify your Google account.');
      } finally {
        setLoading(false);
      }
    },
    [loginWithGoogle, navigate]
  );

  const renderOfficialButton = useCallback(() => {
    const container = buttonContainerRef.current;
    if (!container || !window.google?.accounts?.id || !googleConfigured) return;

    const width = Math.max(220, Math.min(400, Math.floor(container.clientWidth || 320)));
    container.innerHTML = '';

    try {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredentialCallback,
        ux_mode: 'popup',
        itp_support: true,
        use_fedcm_for_button: true,
        auto_select: false,
      });

      window.google.accounts.id.renderButton(container, {
        type: 'standard',
        theme: theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        text: mode === 'signup' ? 'signup_with' : 'signin_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width,
      });
      setRenderedOfficial(true);
    } catch (err) {
      setRenderedOfficial(false);
    }
  }, [clientId, googleConfigured, handleCredentialCallback, mode, theme]);

  useEffect(() => {
    if (!googleConfigured) return;
    let active = true;

    loadGoogleGsiScript()
      .then(() => {
        if (!active) return;
        setScriptState('ready');
        renderOfficialButton();
      })
      .catch(() => {
        if (!active) return;
        setScriptState('error');
      });

    return () => {
      active = false;
      if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);
    };
  }, [googleConfigured, renderOfficialButton]);

  // Keep official button width responsive when rotating phone or resizing
  useEffect(() => {
    if (scriptState !== 'ready' || !buttonContainerRef.current || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    let lastWidth = Math.floor(buttonContainerRef.current.clientWidth || 0);
    const observer = new ResizeObserver((entries) => {
      const nextWidth = Math.floor(entries[0]?.contentRect?.width || 0);
      if (nextWidth > 0 && Math.abs(nextWidth - lastWidth) > 8) {
        lastWidth = nextWidth;
        renderOfficialButton();
      }
    });
    observer.observe(buttonContainerRef.current);
    return () => observer.disconnect();
  }, [scriptState, renderOfficialButton]);

  // Fallback OAuth2 popup handler if the official GIS button couldn't render
  const handleFallbackClick = () => {
    setError('');
    if (!googleConfigured) {
      setError('Google sign-in is not configured yet. Please use your email and password.');
      return;
    }
    if (isLanIp) {
      setError(`Google Sign-In cannot run on a local IP (${hostname}). Open on localhost/HTTPS or sign in with email & password.`);
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      setError('Google sign-in failed to load. Check your internet connection or use email & password.');
      return;
    }

    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'email profile openid',
      callback: async (response) => {
        if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);
        if (response.error || !response.access_token) {
          setError(response.error_description || 'Google sign-in was cancelled or failed.');
          setLoading(false);
          return;
        }
        try {
          await loginWithGoogle({ access_token: response.access_token });
          navigate('/');
        } catch (err) {
          setError(err.message || 'Failed to verify your Google account.');
        } finally {
          setLoading(false);
        }
      },
      error_callback: (err) => {
        if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);
        const msg =
          err?.type === 'popup_failed_to_open'
            ? 'Your browser blocked the Google sign-in popup. Allow popups or sign in with email & password.'
            : err?.message || 'Google sign-in was cancelled or failed.';
        setError(msg);
        setLoading(false);
      },
    });

    setLoading(true);
    // Guard against mobile browsers silently blocking popups without firing error_callback
    if (popupTimeoutRef.current) clearTimeout(popupTimeoutRef.current);
    popupTimeoutRef.current = setTimeout(() => {
      setLoading(false);
    }, 30000);

    client.requestAccessToken({ prompt: 'select_account' });
  };

  return (
    <div className="space-y-2.5 w-full">
      {/* Official GIS button container (handles mobile Chrome, iOS Safari & FedCM cleanly) */}
      {googleConfigured && !isLanIp && (
        <div className="relative w-full flex justify-center min-h-[44px]">
          <div
            ref={buttonContainerRef}
            className={`w-full flex justify-center overflow-hidden rounded-xl ${loading ? 'opacity-50 pointer-events-none' : ''}`}
          />
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 gap-2">
              <div className="w-4 h-4 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
              <span>Signing in with Google…</span>
            </div>
          )}
        </div>
      )}

      {/* Custom fallback button shown while script loads, if unconfigured/LAN IP, or if renderButton failed */}
      {(!googleConfigured || isLanIp || !renderedOfficial) && (
        <button
          type="button"
          onClick={handleFallbackClick}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-white rounded-xl font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-600 transition shadow-sm disabled:opacity-50 min-h-[44px]"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
          ) : (
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
          )}
          <span>{loading ? 'Signing in with Google…' : label}</span>
        </button>
      )}

      {isLanIp && googleConfigured && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 text-center leading-snug bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl px-3 py-2">
          Testing on local IP ({hostname}): Google OAuth requires <strong>localhost</strong> or an <strong>HTTPS</strong> URL. Use email &amp; password here, or open via HTTPS.
        </p>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 text-center leading-snug">{error}</p>
      )}

      {!googleConfigured && (
        <p className="text-[10px] text-slate-400 text-center">
          Google sign-in is not available on this deployment. Please sign in with your email and password.
        </p>
      )}
    </div>
  );
}
