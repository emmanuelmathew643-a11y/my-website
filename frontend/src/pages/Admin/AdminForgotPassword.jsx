import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import adminApi from '../../utils/adminApi';
import { useToast } from './components/AdminUI';
import {
  GraduationCap, Mail, KeyRound, Lock, Eye, EyeOff, Loader2,
  ShieldCheck, ArrowLeft, CheckCircle2, AlertCircle,
} from 'lucide-react';

/**
 * Admin password reset — mirror of the user flow but restricted to existing
 * administrator accounts. Codes are emailed, verified, then exchanged for a
 * short-lived reset token used to set the new password.
 */
export default function AdminForgotPassword() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [devCode, setDevCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const messageOf = (err) => err.response?.data?.error || err.message || 'Something went wrong.';

  const requestCode = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminApi.post('/forgot-password', { email: email.trim() });
      const data = res.data?.data || {};
      if (data.dev_code) setDevCode(data.dev_code);
      setCooldown(60);
      setStep(2);
      toast.success(`Code sent to ${data.email || email}`);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminApi.post('/verify-reset-code', { email: email.trim(), code: code.trim() });
      setResetToken(res.data?.data?.reset_token || '');
      setStep(3);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await adminApi.post('/reset-password', { reset_token: resetToken, password });
      toast.success('Admin password updated. Please sign in.');
      navigate('/admin/login');
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-shadow';

  const steps = ['Email', 'Verify', 'Reset'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-blue-500/30 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl" />
      </div>

      <div className="w-full max-w-md relative">
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 sm:p-8 text-center">
            <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center mb-3 ring-1 ring-white/30">
              <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">Student Hub Rwanda</h1>
            <p className="text-[11px] text-blue-200 mt-1 uppercase tracking-widest font-semibold">Administration Portal</p>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-center gap-2 mb-6">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Reset Admin Password</h2>
            </div>

            {/* Step indicator */}
            <div className="flex items-center gap-2 mb-6">
              {steps.map((label, i) => (
                <React.Fragment key={label}>
                  <div className="flex items-center gap-1.5">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                        step > i + 1
                          ? 'bg-emerald-500 text-white'
                          : step === i + 1
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {step > i + 1 ? <CheckCircle2 className="w-3.5 h-3.5" /> : i + 1}
                    </div>
                    <span className={`text-[11px] font-semibold ${step === i + 1 ? 'text-blue-600' : 'text-slate-400'}`}>
                      {label}
                    </span>
                  </div>
                  {i < steps.length - 1 && <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />}
                </React.Fragment>
              ))}
            </div>

            {error && (
              <div role="alert" className="mb-4 p-3 rounded-xl text-xs font-medium flex items-start gap-2 border bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-600 dark:text-red-400">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {step === 1 && (
              <form onSubmit={requestCode} className="space-y-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter your administrator email. A 6-digit code will be sent to it.
                </p>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@studenthub.rw"
                    className={inputClass}
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-600/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  {loading ? 'Sending…' : 'Send Reset Code'}
                </button>
              </form>
            )}

            {step === 2 && (
              <form onSubmit={verifyCode} className="space-y-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter the code sent to <span className="font-semibold text-slate-700 dark:text-slate-200">{email}</span>. It expires in 10 minutes.
                </p>

                {devCode && (
                  <div className="p-3 text-xs rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-400">
                    Dev mode (email not configured): your code is <span className="font-bold tracking-widest">{devCode}</span>
                  </div>
                )}

                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className={`${inputClass} tracking-[0.5em] font-semibold`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || code.length !== 6}
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-600/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  {loading ? 'Verifying…' : 'Verify Code'}
                </button>

                <div className="flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() => { setStep(1); setCode(''); setError(''); }}
                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Change email
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={requestCode}
                    className="text-blue-600 hover:underline font-semibold disabled:opacity-50 disabled:no-underline"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <form onSubmit={resetPassword} className="space-y-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Choose a strong password of at least 8 characters, including a letter and a number.
                </p>

                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="New password"
                    className={`${inputClass} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Confirm new password"
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-600/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  {loading ? 'Updating…' : 'Change Password'}
                </button>
              </form>
            )}

            <div className="mt-6 text-center">
              <Link to="/admin/login" className="text-xs font-semibold text-blue-600 hover:underline">
                Back to admin sign in
              </Link>
            </div>
          </div>
        </div>

        <p className="text-center text-[10px] text-slate-400/80 mt-4">
          © {new Date().getFullYear()} Student Hub Rwanda
        </p>
      </div>
    </div>
  );
}
