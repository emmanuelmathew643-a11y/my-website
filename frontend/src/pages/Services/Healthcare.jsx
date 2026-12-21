import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePremium } from '../../hooks/usePremium';
import {
  ArrowLeft,
  HeartPulse,
  Shield,
  Phone,
  MapPin,
  CheckCircle,
  AlertCircle,
  Crown,
  Sparkles,
  Check
} from 'lucide-react';

export default function Healthcare() {
  const navigate = useNavigate();
  const { isPremium, requirePremium, openPremium, PremiumModal } = usePremium();
  const [teleconsultBooked, setTeleconsultBooked] = useState(false);

  const hospitals = [
    {
      name: 'King Faisal Hospital (KFH Rwanda)',
      type: 'Tertiary Referral & Multi-specialty',
      location: 'Kacyiru, Kigali',
      phone: '+250 252 588 888 / 3900',
      popular: 'Specialist clinics, emergency ICU, international insurance acceptance'
    },
    {
      name: 'CHUK (Centre Hospitalier Universitaire de Kigali)',
      type: 'National Teaching Hospital',
      location: 'KN 4 Ave, Nyarugenge, Kigali',
      phone: '+250 788 868 240 / +250 252 575 408',
      popular: 'General university hospital, 24/7 student accident & emergency'
    },
    {
      name: 'Rwanda Military Hospital (RMH)',
      type: 'Military & Public Referral Hospital',
      location: 'Kanombe, Kicukiro, Kigali',
      phone: '+250 252 586 420',
      popular: 'Comprehensive diagnostics, orthopedics, general medicine'
    },
    {
      name: 'Kibagabaga District Hospital',
      type: 'Public District Hospital',
      location: 'Gasabo District, Kigali',
      phone: '+250 788 305 703',
      popular: 'Primary community care, Mutuelle de Santé primary referrals'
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
      <div className="bg-gradient-to-r from-rose-600 to-pink-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-white/20 rounded-2xl">
            <HeartPulse className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Student Healthcare & Insurance</h1>
            <p className="text-xs text-rose-100 mt-0.5">
              Hospitals in Kigali, pharmacies, and Mutuelle de Santé enrollment in Rwanda.
            </p>
          </div>
        </div>
      </div>

      {/* Mutuelle de Santé / RSSB Insurance Spotlight */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 rounded-xl">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Health Insurance (RSSB / Mutuelle de Santé / RAMA)
            </h3>
            <p className="text-xs text-slate-500">Universal healthcare coverage for all residents and students.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-2">
            <span className="font-bold text-slate-800 dark:text-white">Mutuelle de Santé (Community-Based Insurance):</span>
            <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
              <li>• Cost: approx. 3,000 to 7,000 RWF per year depending on Ubudehe category.</li>
              <li>• Covers consultations, standard medications, and hospital admissions.</li>
              <li>• Payable conveniently on your phone via Irembo (*182*3*7#).</li>
            </ul>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-2">
            <span className="font-bold text-slate-800 dark:text-white">Private & Student Medical Cards:</span>
            <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
              <li>• Many universities partner with Sanlam, Radiant, or MMI.</li>
              <li>• Accepted directly at top private clinics without upfront cash deposits.</li>
              <li>• Check with your university's Student Affairs office upon arrival.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Major Hospitals in Kigali */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          Key Hospitals & Clinics in Kigali
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {hospitals.map((h) => (
            <div
              key={h.name}
              className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm space-y-3"
            >
              <div>
                <span className="text-[10px] font-semibold text-rose-500 uppercase">{h.type}</span>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">{h.name}</h4>
              </div>

              <div className="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <MapPin className="w-3.5 h-3.5 text-rose-500" />
                  <span>{h.location}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-blue-500" />
                  <span className="font-semibold text-blue-600">{h.phone}</span>
                </div>
                <div className="text-[11px] text-slate-400 pt-1">
                  Features: {h.popular}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Premium On-Call Student Doctor Desk */}
      <div className="bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-rose-600/10 border-2 border-dashed border-rose-300 dark:border-rose-700 rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-md">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  24/7 Premium Student Tele-Health & Mutuelle Concierge
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-600 text-white rounded-md">
                  PREMIUM CARE
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Instant doctor phone consults, prescription translation, and expedited Mutuelle de Santé enrollment assistance.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              requirePremium(() => {
                setTeleconsultBooked(true);
                setTimeout(() => setTeleconsultBooked(false), 3000);
              });
            }}
            className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-700 hover:to-amber-600 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-500/20 transition flex items-center gap-2 shrink-0 self-start sm:self-auto"
          >
            {teleconsultBooked ? (
              <>
                <Check className="w-4 h-4" />
                <span>Doctor Helpline Connected!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{isPremium ? 'Connect with On-Call Doctor' : 'Unlock with Premium'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {PremiumModal}
    </div>
  );
}
