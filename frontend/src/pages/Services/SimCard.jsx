import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Smartphone,
  PhoneCall,
  Wifi,
  Copy,
  Check,
  Zap,
  Info
} from 'lucide-react';

export default function SimCard() {
  const navigate = useNavigate();
  const [copiedCode, setCopiedCode] = useState(null);

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const ussdCodes = [
    { title: 'MTN Mobile Money Menu', code: '*182#', desc: 'Main MoMo menu for all transactions', network: 'MTN' },
    { title: 'Send Money to MoMo', code: '*182*1*1#', desc: 'Direct prompt to enter phone number and amount', network: 'MTN' },
    { title: 'Buy Airtime (Ikarita)', code: '*182*2*1#', desc: 'Purchase calling credit directly from MoMo balance', network: 'MTN' },
    { title: 'Pay Electricity (Cashpower)', code: '*182*2*2#', desc: 'Buy REG/EUCL prepaid electricity meter tokens', network: 'MTN' },
    { title: 'Pay Irembo Services', code: '*182*3*7#', desc: 'Pay for student permits and government services with billing code', network: 'MTN' },
    { title: 'Check MoMo Balance', code: '*182*6*1#', desc: 'Check current mobile wallet balance', network: 'MTN' },
    { title: 'Buy Internet Data Bundle', code: '*345#', desc: 'Daily, weekly, or monthly student data packages', network: 'MTN' },
    { title: 'Airtel Money Menu', code: '*500#', desc: 'Main menu for Airtel Money transactions', network: 'Airtel' },
    { title: 'Airtel Data Bundles', code: '*255#', desc: 'Affordable internet packages for Airtel subscribers', network: 'Airtel' },
    { title: 'Check Airtime Credit', code: '*131#', desc: 'View remaining calling credit on MTN', network: 'MTN' },
    { title: 'MTN Customer Support', code: '100', desc: 'Toll-free customer service helpline', network: 'MTN' },
    { title: 'Airtel Customer Support', code: '100', desc: 'Toll-free customer care line', network: 'Airtel' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/services')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Services</span>
      </button>

      {/* Header */}
      <div className="bg-gradient-to-r from-amber-500 to-amber-600 rounded-3xl p-6 sm:p-8 text-slate-950 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-black/10 rounded-2xl">
            <Smartphone className="w-6 h-6 text-slate-950" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">SIM Card & MTN Mobile Money (MoMo)</h1>
            <p className="text-xs text-amber-950 font-medium mt-0.5">
              Registration guide, internet bundles, and essential USSD shortcodes in Rwanda.
            </p>
          </div>
        </div>
      </div>

      {/* SIM Registration Instructions */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <span>How to Get & Register Your SIM Card</span>
        </h3>
        <p className="text-xs text-slate-500">
          In Rwanda, SIM cards must be legally registered with biometric fingerprinting according to RURA regulations.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-1">
            <span className="font-bold text-slate-800 dark:text-white">1. Where to Buy:</span>
            <p className="text-slate-600 dark:text-slate-300">
              MTN / Airtel Service Centers (Kigali Heights, UTC, Grand Pension, or campus kiosks).
            </p>
          </div>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-1">
            <span className="font-bold text-slate-800 dark:text-white">2. What to Bring:</span>
            <p className="text-slate-600 dark:text-slate-300">
              Original Passport or Rwandan National ID (cost: 500 – 1,000 RWF).
            </p>
          </div>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-1">
            <span className="font-bold text-slate-800 dark:text-white">3. Activate MoMo:</span>
            <p className="text-slate-600 dark:text-slate-300">
              Dial *182# immediately to set a secure 5-digit PIN for your mobile wallet.
            </p>
          </div>
        </div>
      </div>

      {/* Quick USSD Dial Code Cheatsheet */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Essential Shortcodes & Dial Numbers
          </h3>
          <span className="text-xs text-slate-400">Click any code to copy to clipboard</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ussdCodes.map((item, idx) => (
            <div
              key={idx}
              onClick={() => copyToClipboard(item.code)}
              className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:border-amber-300 dark:hover:border-amber-600 transition-all cursor-pointer flex items-center justify-between group"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${item.network === 'MTN' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>
                    {item.network}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                    {item.title}
                  </h4>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{item.desc}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0 ml-3">
                <span className="font-mono text-xs font-bold px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg">
                  {item.code}
                </span>
                <button className="p-1 text-slate-400 group-hover:text-blue-600">
                  {copiedCode === item.code ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
