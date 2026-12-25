import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ArrowLeft, FileText } from 'lucide-react';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-[#f0f4f8] dark:bg-slate-950 text-slate-800 dark:text-slate-100">
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
              Student Hub Rwanda
            </span>
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-10 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                Terms of Service
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">Effective Date: December 2026</p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">1. Acceptance of Terms</h2>
            <p>
              By accessing or creating an account on Student Hub Rwanda, you agree to abide by these Terms of
              Service and use the platform responsibly as a student, seller, housing agent, or community member in Rwanda.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">2. Listings &amp; Community Conduct</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Provide truthful descriptions, locations, and RWF prices for housing, marketplace items, and services.</li>
              <li>Do not post fraudulent listings, harassment, spam, or misleading payment screenshots.</li>
              <li>Group admins approve member requests and moderators may remove reported content violating student safety.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">3. Premium Upgrades &amp; Verification</h2>
            <p>
              Optional Premium upgrades submitted via MTN Mobile Money are activated once verified by a platform
              administrator. Transport fare estimates reflect public RURA guidance and live routing approximations.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">4. Contact</h2>
            <p>
              Questions about these terms or our{' '}
              <Link to="/privacy" className="text-blue-600 hover:underline font-semibold">
                Privacy Policy
              </Link>{' '}
              can be sent to{' '}
              <a href="mailto:emmanuelmathew643@gmail.com" className="text-blue-600 hover:underline font-semibold">
                emmanuelmathew643@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
