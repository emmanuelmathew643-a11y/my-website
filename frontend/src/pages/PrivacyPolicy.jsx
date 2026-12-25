import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ArrowLeft, ShieldCheck } from 'lucide-react';

export default function PrivacyPolicy() {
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
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                Privacy Policy
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">Effective Date: December 2026</p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">1. Information We Collect</h2>
            <p>
              Student Hub Rwanda collects only the information needed to provide campus housing discovery,
              student marketplace listings, RWF budgeting tools, community groups, and Rwanda transport estimates.
              When you register or sign in with Google, we receive your name, email address, and profile avatar.
              Optional student profile fields include university, academic program, year, phone number, and city.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">2. How We Use Your Data</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Authenticate your student session and protect your account.</li>
              <li>Display listings, roommate profiles, or group messages that you choose to publish.</li>
              <li>Review verification requests, MoMo upgrade proofs, and safety reports submitted by users.</li>
              <li>Calculate campus transport routes and fares from coordinates you enter or share.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">3. Google Sign-In &amp; Third-Party Services</h2>
            <p>
              When you use Continue with Google, Student Hub Rwanda verifies your Google identity token strictly
              for authentication (`email`, `profile`, and `openid`). We do not sell student data or access private
              Google Drive, Gmail, or calendar data.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">4. Data Retention &amp; Contact</h2>
            <p>
              You may update your profile details anytime in Settings or request account removal by contacting{' '}
              <a href="mailto:emmanuelmathew643@gmail.com" className="text-blue-600 hover:underline font-semibold">
                emmanuelmathew643@gmail.com
              </a>
              . Review our{' '}
              <Link to="/terms" className="text-blue-600 hover:underline font-semibold">
                Terms of Service
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
