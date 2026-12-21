import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import {
  Crown, X, Check, Sparkles, ArrowRight, Smartphone, ShieldCheck
} from 'lucide-react';

/**
 * usePremium hook
 * - isPremium: whether the current user is on the premium plan
 * - requirePremium(action): runs action if premium, otherwise opens the upsell modal
 * - PremiumModal: the modal JSX to render (place once in the page)
 *
 * All payments are handled on the dedicated /premium page, where the student
 * sends the money via MTN Mobile Money, uploads a screenshot, and an
 * administrator approves the payment.
 */
export function usePremium() {
  const { isPremium } = useAuth();
  const { premiumMonthlyPrice } = useSettings();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const monthlyPrice = Number(premiumMonthlyPrice) || 5000;
  const priceDisplay = `${monthlyPrice.toLocaleString()} RWF`;

  const requirePremium = (action) => {
    if (isPremium) {
      action && action();
    } else {
      setOpen(true);
    }
  };

  const goToPremium = () => {
    setOpen(false);
    navigate('/premium');
  };

  const PremiumModal = open ? (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-lg overflow-hidden border border-amber-200 dark:border-amber-800 shadow-2xl relative">

        {/* Header */}
        <div className="bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 p-5 relative">
          <button
            onClick={() => setOpen(false)}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-white/30 hover:bg-white/50 text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/30 backdrop-blur flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">Upgrade to Premium</h3>
              <p className="text-xs text-white/90">Unlock listing, selling &amp; premium services</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* What you unlock */}
          <div className="grid grid-cols-2 gap-2">
            {[
              'Add Housing Listings',
              'List Marketplace Products',
              'Post Opportunities',
              'Create Communities',
              'Delete Your Listings',
              'Premium Services',
            ].map((f, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
                <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {f}
              </div>
            ))}
          </div>

          {/* How payment works */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Smartphone className="w-4 h-4 text-amber-500" />
              Pay with MTN Mobile Money
            </div>
            <ol className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 list-decimal list-inside">
              <li>Send <span className="font-bold text-slate-700 dark:text-slate-200">{priceDisplay}</span> to the platform MoMo number.</li>
              <li>Upload a screenshot of your payment confirmation.</li>
              <li>An administrator verifies it and activates your Premium.</li>
            </ol>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-slate-400">Starting from:</span>
            <span className="font-extrabold text-slate-900 dark:text-white">{priceDisplay} / month</span>
          </div>

          <button
            onClick={goToPremium}
            className="w-full py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-amber-500/30 transition flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" /> Continue to payment
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
            <ShieldCheck className="w-3 h-3 text-emerald-500" />
            <span>Reviewed by a real administrator</span>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return { isPremium, requirePremium, PremiumModal, openPremium: () => setOpen(true) };
}
