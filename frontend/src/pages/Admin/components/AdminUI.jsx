import React, { createContext, useContext, useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Loader2, CheckCircle2, AlertTriangle, Info, XCircle, X, Search, Inbox } from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Toasts                                                             */
/* ------------------------------------------------------------------ */

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: { bar: 'bg-emerald-500', icon: CheckCircle2, iconColor: 'text-emerald-500' },
  error: { bar: 'bg-red-500', icon: XCircle, iconColor: 'text-red-500' },
  warning: { bar: 'bg-amber-500', icon: AlertTriangle, iconColor: 'text-amber-500' },
  info: { bar: 'bg-blue-500', icon: Info, iconColor: 'text-blue-500' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((type, message, options = {}) => {
    if (!message) return;
    const id = ++idRef.current;
    const duration = options.duration ?? 4000;
    setToasts((list) => [...list, { id, type, message, title: options.title }]);
    if (duration > 0) setTimeout(() => dismiss(id), duration);
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (m, o) => push('success', m, o),
    error: (m, o) => push('error', m, o),
    warning: (m, o) => push('warning', m, o),
    info: (m, o) => push('info', m, o),
    dismiss,
  }), [push, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2.5 w-[min(92vw,22rem)] pointer-events-none">
        {toasts.map((t) => {
          const style = TOAST_STYLES[t.type] || TOAST_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto relative overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl shadow-slate-900/10 animate-admin-toast-in"
            >
              <span className={`absolute left-0 top-0 bottom-0 w-1 ${style.bar}`} />
              <div className="flex items-start gap-3 pl-4 pr-3 py-3">
                <Icon className={`w-[18px] h-[18px] mt-0.5 shrink-0 ${style.iconColor}`} />
                <div className="flex-1 min-w-0">
                  {t.title && <p className="text-xs font-bold text-slate-900 dark:text-white">{t.title}</p>}
                  <p className="text-xs text-slate-600 dark:text-slate-300 break-words">{t.message}</p>
                </div>
                <button
                  onClick={() => dismiss(t.id)}
                  className="p-1 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Safe no-op fallback so pages never crash if rendered outside the provider.
    return { success: () => {}, error: () => {}, warning: () => {}, info: () => {}, dismiss: () => {} };
  }
  return ctx;
};

/* ------------------------------------------------------------------ */
/*  Confirm dialog (promise based)                                     */
/* ------------------------------------------------------------------ */

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolverRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setBusy(false);
      setState({
        title: options.title || 'Are you sure?',
        message: options.message || '',
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        tone: options.tone || 'danger',
      });
    });
  }, []);

  const close = useCallback((value) => {
    setState(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    if (resolve) resolve(value);
  }, []);

  useEffect(() => {
    if (!state) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, close]);

  const toneStyles = {
    danger: 'bg-red-600 hover:bg-red-700',
    primary: 'bg-blue-600 hover:bg-blue-700',
    success: 'bg-emerald-600 hover:bg-emerald-700',
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-admin-fade-in"
          onClick={() => close(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 animate-admin-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className={`w-12 h-12 mx-auto rounded-full flex items-center justify-center mb-3 ${
                state.tone === 'danger' ? 'bg-red-100 dark:bg-red-950/50' : 'bg-blue-100 dark:bg-blue-950/50'
              }`}>
                <AlertTriangle className={`w-6 h-6 ${state.tone === 'danger' ? 'text-red-600' : 'text-blue-600'}`} />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{state.title}</h3>
              {state.message && <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{state.message}</p>}
            </div>
            <div className="flex gap-2.5 px-6 pb-6">
              <button
                onClick={() => close(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                {state.cancelText}
              </button>
              <button
                autoFocus
                disabled={busy}
                onClick={() => { setBusy(true); close(true); }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition disabled:opacity-60 ${toneStyles[state.tone] || toneStyles.danger}`}
              >
                {state.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    // Fallback to the native dialog if used outside the provider.
    return async (options = {}) => {
      const msg = options.message || options.title || 'Are you sure?';
      return window.confirm(msg);
    };
  }
  return ctx;
};

/* ------------------------------------------------------------------ */
/*  Layout primitives                                                  */
/* ------------------------------------------------------------------ */

export function PageHeader({ title, subtitle, action, breadcrumb }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div className="min-w-0">
        {breadcrumb && (
          <nav className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            <span>Admin</span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="text-blue-600 truncate">{breadcrumb}</span>
          </nav>
        )}
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white truncate">{title}</h1>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({ title, value, icon: Icon, color = 'blue', trend, trendLabel }) {
  const colors = {
    blue: 'from-blue-500 to-blue-600 shadow-blue-500/30',
    green: 'from-emerald-500 to-emerald-600 shadow-emerald-500/30',
    amber: 'from-amber-500 to-amber-600 shadow-amber-500/30',
    purple: 'from-purple-500 to-purple-600 shadow-purple-500/30',
    red: 'from-red-500 to-red-600 shadow-red-500/30',
    cyan: 'from-cyan-500 to-cyan-600 shadow-cyan-500/30',
    slate: 'from-slate-600 to-slate-700 shadow-slate-500/30',
  };

  return (
    <div className="group bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 truncate">{title}</p>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5 truncate">{value}</p>
          {trend !== undefined && trend !== null && (
            <p className={`text-[10px] font-semibold mt-1 ${trend >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}% {trendLabel || ''}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br ${colors[color] || colors.blue} shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
        )}
      </div>
    </div>
  );
}

export function Card({ children, className = '' }) {
  return (
    <div className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title = 'No data available', subtitle, icon: Icon = Inbox, action }) {
  return (
    <div className="py-14 px-6 text-center">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6 text-slate-400" />
      </div>
      <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{title}</p>
      {subtitle && <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">{subtitle}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function DataTable({ columns, data, loading, emptyText = 'No data available', minWidth = 720 }) {
  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-xs text-slate-500">Loading data…</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return <EmptyState title={emptyText} subtitle="Nothing to display here right now." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full" style={{ minWidth }}>
        <thead className="sticky top-0 z-10">
          <tr className="bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
            {columns.map((col, i) => (
              <th key={i} className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 whitespace-nowrap">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.map((row, ri) => (
            <tr key={row.id || ri} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
              {columns.map((col, ci) => (
                <td key={ci} className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {col.render ? col.render(row) : row[col.accessor]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Badge({ children, color = 'slate' }) {
  const colors = {
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
    red: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
    blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400',
    purple: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400',
    cyan: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${colors[color] || colors.slate}`}>
      {children}
    </span>
  );
}

export function Button({ children, variant = 'primary', size = 'sm', className = '', type = 'button', ...props }) {
  const variants = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20',
    secondary: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700',
    danger: 'bg-red-600 hover:bg-red-700 text-white shadow-sm shadow-red-600/20',
    success: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20',
    outline: 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800',
    ghost: 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 font-bold rounded-lg whitespace-nowrap transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-900 disabled:opacity-50 disabled:pointer-events-none ${variants[variant] || variants.primary} ${sizes[size] || sizes.sm} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…' }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none w-full transition-shadow"
      />
    </div>
  );
}

export function Pagination({ page, pages, onPageChange }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between flex-wrap gap-2 px-4 py-3 border-t border-slate-200 dark:border-slate-800">
      <p className="text-xs text-slate-500">Page {page} of {pages}</p>
      <div className="flex gap-1.5">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Prev
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

export function Select({ value, onChange, options, className = '' }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-shadow ${className}`}
    >
      {options.map((opt, i) => (
        <option key={i} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  );
}

export function Modal({ open, onClose, title, children, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-admin-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl w-full ${sizes[size] || sizes.md} max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 animate-admin-scale-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 sm:p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
