import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Globe,
  MapPin,
  Phone,
  FileText,
  CheckCircle,
  ExternalLink,
  HelpCircle
} from 'lucide-react';

export default function Immigration() {
  const navigate = useNavigate();
  const [selectedCountry, setSelectedCountry] = useState('EAC');

  const permitGuidelines = {
    EAC: {
      title: 'East African Community (Kenya, Uganda, Tanzania, Burundi, South Sudan, DRC)',
      visa: 'Visa Free Entry (Up to 6 Months on arrival with National ID or Passport)',
      permitType: 'Student Pass / EAC Exemption Certificate',
      fee: 'FREE for EAC partner states',
      documents: [
        'Valid Passport or National ID',
        'Official Admission / Acceptance Letter from accredited Rwandan University',
        'Police Clearance Certificate from home country',
        'Passport sized photo with white background',
        'Completed Irembo Student Pass Application form'
      ],
      validity: 'Valid for 1 academic year (renewable)'
    },
    ECOWAS_SADC: {
      title: 'Other African Countries (ECOWAS, SADC, North Africa)',
      visa: 'Visa On Arrival (30 Days gratis or standard visitor entry)',
      permitType: 'Student Visa / Permit (Class H)',
      fee: 'Gratis or 50,000 RWF (Depending on bilateral agreements)',
      documents: [
        'Valid Passport (at least 6 months validity)',
        'Letter of Admission from Rwandan University',
        'Evidence of financial support / sponsorship',
        'Police Clearance Certificate with apostille/translation',
        'Copy of yellow fever vaccination card'
      ],
      validity: 'Valid for duration of study'
    },
    INTERNATIONAL: {
      title: 'International Students (Europe, Americas, Asia, Global)',
      visa: 'Visa on arrival for 30 days ($50 USD) or prior e-Visa via Irembo',
      permitType: 'Student Visa (Class H)',
      fee: '50,000 RWF per year',
      documents: [
        'Original Passport with valid entry visa',
        'Official University Recommendation Letter',
        'Criminal Record Certificate from home jurisdiction',
        'Bank statement showing living maintenance or scholarship proof',
        'Medical insurance certificate in Rwanda'
      ],
      validity: '1 Year Renewable'
    }
  };

  const currentGuide = permitGuidelines[selectedCountry] || permitGuidelines.EAC;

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
      <div className="bg-gradient-to-r from-blue-700 to-indigo-800 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-white/20 rounded-2xl">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Rwanda Immigration & Student Permits</h1>
            <p className="text-xs text-blue-200 mt-0.5">
              Directorate General of Immigration and Emigration (DGIE) Guidelines
            </p>
          </div>
        </div>
      </div>

      {/* Country Selector */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
            Where are you coming from? (Select your home region)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: 'EAC', label: 'East African Community (EAC)' },
              { id: 'ECOWAS_SADC', label: 'Other African Countries' },
              { id: 'INTERNATIONAL', label: 'International / Other Continents' },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedCountry(r.id)}
                className={`p-3.5 rounded-2xl text-xs font-bold border transition text-left ${
                  selectedCountry === r.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 text-slate-700 dark:text-slate-300'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Personalized Requirements Card */}
        <div className="p-5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-4 mt-4">
          <div className="border-b border-slate-200 dark:border-slate-700 pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{currentGuide.title}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 text-xs">
              <div>
                <span className="text-slate-400">Entry Visa:</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{currentGuide.visa}</p>
              </div>
              <div>
                <span className="text-slate-400">Permit Category:</span>
                <p className="font-semibold text-blue-600 dark:text-blue-400 mt-0.5">{currentGuide.permitType}</p>
              </div>
              <div>
                <span className="text-slate-400">Permit Fee:</span>
                <p className="font-semibold text-emerald-600 mt-0.5">{currentGuide.fee}</p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Required Documents to Apply:</h4>
            <div className="space-y-2">
              {currentGuide.documents.map((doc, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{doc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* DGIE Official Office Contacts in Kigali */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <MapPin className="w-4 h-4 text-blue-600" />
          <span>Directorate General of Immigration and Emigration (DGIE) Office</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-1.5">
            <span className="text-slate-400">Physical Address:</span>
            <p className="font-bold text-slate-800 dark:text-white">KG 7 Ave, Kacyiru / Nyarugenge, Kigali</p>
            <p className="text-slate-500">Opposite Ministry of Foreign Affairs</p>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl space-y-1.5">
            <span className="text-slate-400">DGIE Hotline & Support:</span>
            <p className="font-bold text-blue-600">+250 788 311 811 / +250 252 585 035</p>
            <p className="text-slate-500">Mon - Fri: 7:00 AM – 5:00 PM</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
          <div className="text-xs">
            <div className="font-bold text-blue-900 dark:text-blue-200">Online Application via IremboGov</div>
            <div className="text-blue-700 dark:text-blue-300 text-[11px]">All student permits are processed digitally online.</div>
          </div>
          <a
            href="https://irembo.gov.rw"
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-blue-700 transition"
          >
            <span>Visit Irembo</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
