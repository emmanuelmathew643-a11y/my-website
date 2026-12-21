import React, { useState } from 'react';
import { Globe, Check } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { LANGUAGES } from '../i18n/translations';

/**
 * Language selector. Renders as a compact globe button (used in the header)
 * or a wider pill (used on the Settings page).
 */
export default function LanguageSwitcher({ variant = 'icon' }) {
  const { language, setLanguage } = useTranslation();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  const pick = (code) => {
    setLanguage(code);
    setOpen(false);
  };

  return (
    // data-i18n-skip keeps the auto-translator from rewriting language names.
    <div className="relative" data-i18n-skip>
      {variant === 'full' ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl hover:border-blue-400 transition"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <Globe className="w-4 h-4 text-blue-600" />
            <span className="text-base">{current.flag}</span>
            {current.label}
          </span>
          <span className="text-[11px] font-bold uppercase text-slate-400">{current.code}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1.5 p-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
          title="Change language"
        >
          <Globe className="w-5 h-5" />
          <span className="text-[11px] font-bold uppercase hidden sm:inline">{current.code}</span>
        </button>
      )}

      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-52 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 py-2 z-30 animate-in fade-in zoom-in-95 duration-100">
            <div className="px-4 pb-2 mb-1 border-b border-slate-100 dark:border-slate-700">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Language</p>
            </div>
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => pick(lang.code)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors ${
                  language === lang.code
                    ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-bold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                }`}
              >
                <span className="text-lg leading-none">{lang.flag}</span>
                <span className="flex-1">{lang.label}</span>
                {language === lang.code && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
