import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePremium } from '../../hooks/usePremium';
import { ArrowLeft, Building, Phone, MapPin, CheckCircle, ExternalLink, CreditCard, Crown, Sparkles, Check } from 'lucide-react';

export default function Banking() {
  const navigate = useNavigate();
  const { isPremium, requirePremium, openPremium, PremiumModal } = usePremium();
  const [consultationBooked, setConsultationBooked] = useState(false);

  const banks = [
    {
      name: 'Bank of Kigali (BK)',
      desc: 'Largest bank in Rwanda. Offers specialized BK Student Account with zero monthly maintenance fee.',
      locations: 'Branches across Kigali (UTC Nyarugenge, Remera, Kicukiro, Gisozi) and in every university town.',
      phone: '+250 788 143 000 / 4455',
      website: 'www.bk.rw',
      popularFor: 'Student accounts, widespread ATMs, BK Mobile App'
    },
    {
      name: 'BPR Bank Rwanda (Part of Atlas Mara)',
      desc: 'High student adoption with branches in nearly every sector and campus proximity.',
      locations: 'Kigali City Center, Huye (near UR campus), Musanze, Rubavu.',
      phone: '+250 252 501 020 / 1500',
      website: 'www.bpr.rw',
      popularFor: 'Campus branches, easy deposits, low account opening barrier'
    },
    {
      name: 'Equity Bank Rwanda',
      desc: 'Regional bank connecting Rwanda with Kenya, Uganda, DRC, South Sudan. Instant account opening.',
      locations: 'Grand Pension Plaza, Nyabugogo, Remera, Rubavu.',
      phone: '+250 788 190 000',
      website: 'www.equitybank.co.rw',
      popularFor: 'Cross-border EAC remittances, EazzyBanking app'
    },
    {
      name: 'I&M Bank Rwanda',
      desc: 'Modern banking with strong online services and international MasterCard/Visa issuance.',
      locations: 'Boulevard de la Révolution, Kigali Heights, Remera.',
      phone: '+250 788 162 000 / 2222',
      website: 'www.imbank.com/rwanda',
      popularFor: 'International wires, contactless debit cards'
    }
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
      <div className="bg-gradient-to-r from-emerald-700 to-teal-800 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-white/20 rounded-2xl">
            <Building className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Student Banking & Remittances</h1>
            <p className="text-xs text-teal-200 mt-0.5">
              Opening bank accounts, local ATMs, and Dahabshiil international money transfer in Rwanda.
            </p>
          </div>
        </div>
      </div>

      {/* Dahabshiil Remittances Spotlight */}
      <div className="bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 dark:border-amber-700/60 rounded-3xl p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 font-black flex items-center justify-center text-xs">
              DAHAB
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Dahabshiil Money Transfer Rwanda
              </h3>
              <p className="text-xs text-slate-500">Fast international transfers for students receiving tuition & living allowances.</p>
            </div>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-full">
            Recommended for Transfers
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
          <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
            <span className="text-slate-400">Main Office Kigali:</span>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">CHIC Building & UTC Nyarugenge</p>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
            <span className="text-slate-400">Phone & WhatsApp:</span>
            <p className="font-semibold text-blue-600 mt-0.5">+250 788 300 353 / +250 788 382 727</p>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
            <span className="text-slate-400">Requirements:</span>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">Passport / ID + MTCN Transaction Code</p>
          </div>
        </div>
      </div>

      {/* Guide: How to open a Student Account */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          How to Open a Student Bank Account in Rwanda
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-2">
            <span className="font-bold text-slate-800 dark:text-white">Required Documents:</span>
            <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span>Original National ID card or Passport</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span>Student ID Card or Admission Letter</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span>2 Passport-size color photographs</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span>Proof of residence (Sector certificate or tenancy contract)</span>
              </li>
            </ul>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-2">
            <span className="font-bold text-slate-800 dark:text-white">Student Banking Tips:</span>
            <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
              <li>• Link your bank account with MTN MoMo to push/pull cash instantly.</li>
              <li>• Request an international Visa or MasterCard for paying online school fees.</li>
              <li>• Ask for zero-ledger monthly maintenance student packages.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Major Banks List */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          Major Banks in Rwanda
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {banks.map((b) => (
            <div
              key={b.name}
              className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">{b.name}</h4>
                <CreditCard className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xs text-slate-500">{b.desc}</p>
              <div className="text-[11px] space-y-1 text-slate-600 dark:text-slate-300">
                <div><span className="text-slate-400">Locations:</span> {b.locations}</div>
                <div><span className="text-slate-400">Helpline:</span> <span className="font-semibold text-blue-600">{b.phone}</span></div>
                <div><span className="text-slate-400">Best for:</span> {b.popularFor}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Premium Fast-Track Banking & Transfer Desk */}
      <div className="bg-gradient-to-r from-amber-500/10 via-yellow-500/10 to-amber-600/10 border-2 border-dashed border-amber-300 dark:border-amber-700 rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-500 text-white flex items-center justify-center shadow-md">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Premium Student Fast-Track Desk
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500 text-white rounded-md">
                  VIP SERVICE
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Direct referral letter to BK & Dahabshiil branch managers for instant account opening & waiver of waiting lines.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              requirePremium(() => {
                setConsultationBooked(true);
                setTimeout(() => setConsultationBooked(false), 3000);
              });
            }}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white font-bold text-xs rounded-xl shadow-md shadow-amber-500/20 transition flex items-center gap-2 shrink-0 self-start sm:self-auto"
          >
            {consultationBooked ? (
              <>
                <Check className="w-4 h-4" />
                <span>Fast-Track Desk Activated!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{isPremium ? 'Book Fast-Track Desk' : 'Unlock with Premium'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {PremiumModal}
    </div>
  );
}
