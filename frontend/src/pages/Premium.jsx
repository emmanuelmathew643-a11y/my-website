import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast, useConfirm } from './Admin/components/AdminUI';
import api from '../utils/api';
import {
  Crown,
  Check,
  X,
  Sparkles,
  Building,
  Tag,
  Award,
  ShoppingCart,
  Briefcase,
  Loader2,
  Smartphone,
  ShieldCheck,
  Receipt,
  AlertCircle,
  Clock,
  ArrowRight,
  Gift,
  Upload,
  Copy,
  Image as ImageIcon
} from 'lucide-react';

const premiumFeatures = [
  { icon: Building, title: 'List Housing', desc: 'Add and manage unlimited housing listings for students.' },
  { icon: Tag, title: 'Sell Properties', desc: 'List houses for sale and reach buyers across Rwanda.' },
  { icon: ShoppingCart, title: 'Marketplace Sales', desc: 'Post products for sale and manage your store.' },
  { icon: Award, title: 'Post Opportunities', desc: 'Share internships, jobs, and scholarships with students.' },
  { icon: Briefcase, title: 'Post Student Services', desc: 'Offer peer tutoring, moving, laptop repair, and freelance services.' },
  { icon: X, title: 'Delete Any Listing', desc: 'Remove any of your listings or communities at any time.' },
];

export default function Premium() {
  const { user, isPremium, setPremiumUser, downgradeToFree } = useAuth();
  const { premiumMonthlyPrice, premiumYearlyPrice, momoNumber } = useSettings();
  const toast = useToast();
  const confirm = useConfirm();
  const fileInputRef = useRef(null);

  const [selectedPlan, setSelectedPlan] = useState('monthly'); // 'monthly' | 'yearly'

  // MoMo payment form
  const [phone, setPhone] = useState(user?.phone || '');
  const [transactionRef, setTransactionRef] = useState('');
  const [senderName, setSenderName] = useState(user?.name || '');
  const [note, setNote] = useState('');
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [copied, setCopied] = useState(false);

  // Processing state
  const [processing, setProcessing] = useState(false);
  const [downgrading, setDowngrading] = useState(false);
  const [error, setError] = useState('');
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [lastPaymentInfo, setLastPaymentInfo] = useState(null);
  const [pendingMomo, setPendingMomo] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Pricing calculations (prices come from Admin → Settings, unified in RWF)
  const monthlyPrice = Number(premiumMonthlyPrice) || 5000;
  const yearlyPrice = Number(premiumYearlyPrice) || 50000;
  const monthlyDisplay = `${monthlyPrice.toLocaleString()} RWF`;
  const yearlyDisplay = `${yearlyPrice.toLocaleString()} RWF`;
  const momoDisplay = (momoNumber || '').trim();
  const hasMomoNumber = momoDisplay.length > 0;
  const isMonthly = selectedPlan === 'monthly';
  const priceDisplay = isMonthly ? monthlyDisplay : yearlyDisplay;

  const isPendingReceipt = lastPaymentInfo?.status === 'pending';

  // Load user's payment history and any MoMo payment awaiting admin confirmation
  useEffect(() => {
    let active = true;
    const loadPending = async () => {
      try {
        const res = await api.get('/payments/my-payments');
        const list = res.data?.data || [];
        const pending = list.find(
          (p) => p.provider === 'mtn_momo' && p.status === 'pending'
        );
        if (active) {
          setPaymentHistory(list);
          setPendingMomo(pending || null);
        }
      } catch (err) {
        console.error('Error loading pending payments', err);
      }
    };
    if (user) loadPending();
    return () => { active = false; };
  }, [user, isPremium, showReceiptModal]);

  // Re-check with the backend whether an admin has approved the pending payment
  const handleCheckStatus = async () => {
    setCheckingStatus(true);
    try {
      const res = await api.get('/auth/profile');
      if (res.data.success) {
        setPremiumUser(res.data.data);
        if (res.data.data?.subscription?.plan === 'premium') {
          setPendingMomo(null);
          toast.success('Your Premium access is now active!', { title: 'Approved' });
        } else {
          toast.info('Still waiting for admin review.', { title: 'Pending' });
        }
      }
    } catch (err) {
      toast.error('Could not check your status. Please try again.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleCopyNumber = () => {
    if (!momoDisplay) return;
    navigator.clipboard.writeText(momoDisplay);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
    setError('');
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    setError('');

    if (!hasMomoNumber) {
      return setError('Platform MoMo number is not configured yet. Please contact an administrator.');
    }

    const digits = phone.replace(/\D/g, '');
    if (digits.length < 9) {
      return setError('Please enter a valid Rwandan mobile number (e.g. 0788123456).');
    }

    if (!screenshotFile) {
      return setError('Please upload a screenshot of your MoMo payment confirmation.');
    }

    setProcessing(true);
    try {
      // 1) Upload the payment screenshot
      const formData = new FormData();
      formData.append('file', screenshotFile);
      const uploadRes = await api.post('/upload', formData);
      const screenshotUrl = uploadRes.data?.data?.url;
      if (!screenshotUrl) {
        throw new Error('Could not upload your screenshot. Please try again.');
      }

      // 2) Submit the payment for admin review
      const res = await api.post('/payments/momo-request', {
        phone,
        billing_cycle: selectedPlan,
        screenshot_url: screenshotUrl,
        transaction_ref: transactionRef,
        sender_name: senderName,
        note
      });

      const { reference_id, momo_number, amount, currency, message } = res.data.data;

      setPendingMomo({ reference_id, momo_number, amount, currency, phone, billing_cycle: selectedPlan });
      setLastPaymentInfo({ method: 'momo', phone, amount: priceDisplay, status: 'pending', momoNumber: momo_number });
      setShowReceiptModal(true);
      toast.info(message, { title: 'Submitted for review', duration: 8000 });
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Could not submit your payment. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDowngrade = async () => {
    const ok = await confirm({
      title: 'Cancel Premium Membership',
      message: 'Are you sure you want to cancel your Premium membership? You will lose listing and selling privileges.',
      tone: 'danger',
    });
    if (!ok) return;
    setError('');
    setDowngrading(true);
    try {
      await downgradeToFree();
      toast.success('Subscription canceled. You are now on the Free plan.');
    } catch (err) {
      setError(err.message || 'Downgrade failed. Please try again.');
    } finally {
      setDowngrading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">
      {/* Pending MoMo approval banner */}
      {pendingMomo && !isPremium && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">Payment submitted — awaiting admin review</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Your screenshot is being reviewed. You sent {pendingMomo.amount?.toLocaleString?.() ?? pendingMomo.amount} {pendingMomo.currency} to{' '}
              <span className="font-mono font-bold">{pendingMomo.momo_number}</span>. Premium activates as soon as an admin approves it.
            </p>
          </div>
          <button
            onClick={handleCheckStatus}
            disabled={checkingStatus}
            className="shrink-0 px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-black text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
          >
            {checkingStatus ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
            Check status
          </button>
        </div>
      )}

      {/* Hero Header */}
      <div className="relative rounded-3xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 p-8 sm:p-10 overflow-hidden shadow-xl text-white">
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full -translate-y-20 translate-x-20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur rounded-full text-xs font-bold uppercase tracking-wider">
              <Crown className="w-3.5 h-3.5" />
              OFFICIAL MEMBERSHIP
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold mt-3 tracking-tight">
              {isPremium ? 'You are a Premium Member! 🌟' : 'Student Hub Rwanda Premium'}
            </h1>
            <p className="text-sm text-white/95 mt-2 leading-relaxed">
              {isPremium
                ? 'Your premium subscription is active. You have full listing, selling, and community privileges across Rwanda.'
                : 'Pay securely with MTN Mobile Money: send the amount, upload your payment screenshot, and our team activates your account.'}
            </p>
          </div>

          <div className="shrink-0">
            <div className="bg-white/20 backdrop-blur-md rounded-2xl p-6 text-center border border-white/30 shadow-lg min-w-[200px]">
              {isPremium ? (
                <div>
                  <div className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-500 text-white text-xs font-bold rounded-full mb-2">
                    <Check className="w-3.5 h-3.5" /> Active Plan
                  </div>
                  <div className="text-xl font-black">
                    {(user?.subscription?.billing_cycle === 'yearly' ? yearlyPrice : monthlyPrice).toLocaleString()} RWF
                  </div>
                  <div className="text-xs text-white/80 mt-0.5 capitalize">{user?.subscription?.billing_cycle || 'Monthly'} Pass</div>
                </div>
              ) : (
                <div>
                  <div className="text-xs uppercase font-bold text-white/80">Starting at</div>
                  <div className="text-3xl font-black mt-0.5">{monthlyPrice.toLocaleString()} <span className="text-sm font-medium">RWF</span></div>
                  <div className="text-[11px] text-white/90 mt-1">per month</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Referral Free Alternative Callout Banner */}
      <div className="bg-gradient-to-r from-purple-50 via-pink-50 to-amber-50 dark:from-slate-900 dark:via-purple-950/30 dark:to-slate-900 border border-purple-200 dark:border-purple-800/50 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <Gift className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Don&apos;t want to pay? Get 3 Days of Free Premium!</h3>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300">
                Free Referral
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Refer a friend to Student Hub. When they create an account, use the site for 1 day, and refer another student, you get <strong>3 days of Premium for free</strong>!
            </p>
          </div>
        </div>

        <Link
          to="/referrals"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm shrink-0"
        >
          <span>Refer &amp; Earn Free</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-2xl text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Subscription Details Card */}
      {isPremium ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-amber-200 dark:border-amber-800/60 p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/30">
                <Crown className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Active Subscription</h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400">
                    PAID & ACTIVE
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Reference: <span className="font-mono font-bold text-blue-600">{user?.subscription?.transaction_id || '—'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowReceiptModal(true)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>View Receipt</span>
              </button>
              <button
                onClick={handleDowngrade}
                disabled={downgrading}
                className="px-4 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-bold rounded-xl transition border border-red-200 dark:border-red-900/60 disabled:opacity-50"
              >
                {downgrading ? 'Canceling...' : 'Cancel Subscription'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl">
              <span className="text-slate-400">Current Plan</span>
              <p className="text-sm font-bold text-slate-800 dark:text-white mt-1 capitalize">
                {user?.subscription?.billing_cycle === 'yearly' ? `Annual Pass (${yearlyDisplay})` : `Monthly Pass (${monthlyDisplay})`}
              </p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl">
              <span className="text-slate-400">Payment Channel</span>
              <p className="text-sm font-bold text-slate-800 dark:text-white mt-1 capitalize">MTN Mobile Money</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl">
              <span className="text-slate-400">Activated On</span>
              <p className="text-sm font-bold text-slate-800 dark:text-white mt-1">
                {user?.subscription?.upgraded_at ? new Date(user.subscription.upgraded_at).toLocaleDateString() : 'Today'}
              </p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl">
              <span className="text-slate-400">Next Renewal</span>
              <p className="text-sm font-bold text-emerald-600 mt-1">
                {user?.subscription?.expires_at ? new Date(user.subscription.expires_at).toLocaleDateString() : 'Next Month'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Plan Selection & Payment Form */
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 p-6 sm:p-10 shadow-sm space-y-8">
          {/* Step 1: Choose Billing Plan */}
          <div>
            <div className="text-center max-w-md mx-auto mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 rounded-full">
                Step 1 of 2
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-2">
                Choose Your Subscription Plan
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Cancel anytime with a single click. No hidden fees.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
              {/* Monthly Plan */}
              <div
                onClick={() => setSelectedPlan('monthly')}
                className={`p-6 rounded-3xl border-2 cursor-pointer transition-all relative flex flex-col justify-between ${
                  selectedPlan === 'monthly'
                    ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-md ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      Monthly Plan
                    </span>
                    <input
                      type="radio"
                      checked={selectedPlan === 'monthly'}
                      onChange={() => setSelectedPlan('monthly')}
                      className="w-4 h-4 text-blue-600"
                    />
                  </div>
                  <div className="mt-3">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-white">{monthlyPrice.toLocaleString()}</span>
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 ml-1">RWF</span>
                    <span className="text-xs text-slate-400 ml-1">/ month</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    Ideal for students looking for semester accommodations, trading on the marketplace, or sharing peer services.
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Charges {monthlyDisplay} every 30 days</span>
                </div>
              </div>

              {/* Yearly Plan */}
              <div
                onClick={() => setSelectedPlan('yearly')}
                className={`p-6 rounded-3xl border-2 cursor-pointer transition-all relative flex flex-col justify-between ${
                  selectedPlan === 'yearly'
                    ? 'border-amber-500 bg-amber-50/40 dark:bg-amber-950/20 shadow-md ring-2 ring-amber-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="absolute -top-3 right-6 px-3 py-0.5 bg-gradient-to-r from-amber-500 to-yellow-500 text-white text-[10px] font-extrabold rounded-full shadow-sm uppercase tracking-wider">
                  2 Months Free • Annual Pass
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Annual Pass
                    </span>
                    <input
                      type="radio"
                      checked={selectedPlan === 'yearly'}
                      onChange={() => setSelectedPlan('yearly')}
                      className="w-4 h-4 text-amber-600"
                    />
                  </div>
                  <div className="mt-3">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-white">{yearlyPrice.toLocaleString()}</span>
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 ml-1">RWF</span>
                    <span className="text-xs text-slate-400 ml-1">/ year</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    Full year pass in RWF — save {(Math.max(0, monthlyPrice * 12 - yearlyPrice)).toLocaleString()} RWF compared to paying monthly.
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Full 365-day access (2 months free)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: Pay with MTN Mobile Money */}
          <div className="border-t border-slate-100 dark:border-slate-700 pt-8 max-w-3xl mx-auto">
            <div className="text-center max-w-md mx-auto mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 rounded-full">
                Step 2 of 2
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-2">
                Pay {priceDisplay} with MTN Mobile Money
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Send the money, then upload a screenshot of your payment. An admin verifies it and unlocks Premium.
              </p>
            </div>

            {/* How it works */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              {[
                {
                  n: 1,
                  t: 'Send the money',
                  d: hasMomoNumber
                    ? `Dial *182# → Send Money to ${momoDisplay}.`
                    : 'Dial *182# → Send Money to the platform MoMo number.',
                },
                { n: 2, t: 'Upload the screenshot', d: 'Attach the MoMo confirmation message image.' },
                { n: 3, t: 'Admin verifies', d: 'Your Premium activates once approved.' },
              ].map((s) => (
                <div key={s.n} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                  <div className="w-7 h-7 rounded-lg bg-amber-400 text-black text-xs font-black flex items-center justify-center mb-2">
                    {s.n}
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-white">{s.t}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{s.d}</p>
                </div>
              ))}
            </div>

            {/* Platform MoMo number box */}
            {hasMomoNumber ? (
              <div className="p-5 rounded-3xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Send exactly</div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{priceDisplay}</div>
                  <div className="text-[11px] text-amber-700/90 dark:text-amber-400 mt-1 flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5" /> MTN Mobile Money (dial *182#)
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Platform MoMo number</div>
                  <button
                    type="button"
                    onClick={handleCopyNumber}
                    className="mt-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 font-mono font-extrabold text-slate-900 dark:text-white hover:bg-amber-100/60 transition"
                  >
                    {momoDisplay}
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-3xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 mb-6 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">MoMo payment number not configured yet</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    An administrator needs to set the platform MTN MoMo number in Admin → Platform Settings before MoMo payments can be submitted.
                  </p>
                </div>
              </div>
            )}

            {/* Payment form */}
            <form onSubmit={handleSubmitPayment} className="space-y-4 bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-700">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                    Your MoMo Phone Number
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">+250</span>
                    <input
                      type="tel"
                      value={phone.replace(/^\+?250/, '')}
                      onChange={(e) => setPhone(`+250${e.target.value.replace(/\D/g, '')}`)}
                      placeholder="788 123 456"
                      className="w-full pl-16 pr-4 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 font-mono font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                    Sender Name <span className="text-slate-400 normal-case">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Name on the MoMo account"
                    className="w-full px-4 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                  MoMo Transaction ID <span className="text-slate-400 normal-case">(optional)</span>
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. 1234567890 from your confirmation SMS"
                  className="w-full px-4 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-white font-mono"
                />
              </div>

              {/* Screenshot upload */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                  Payment Screenshot <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {screenshotPreview ? (
                  <div className="flex items-center gap-3 p-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20">
                    <img src={screenshotPreview} alt="Payment screenshot preview" className="w-16 h-16 object-cover rounded-xl border border-emerald-200 dark:border-emerald-800" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{screenshotFile?.name}</p>
                      <p className="text-[11px] text-slate-500">{Math.round((screenshotFile?.size || 0) / 1024)} KB</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setScreenshotFile(null); setScreenshotPreview(''); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white/60 transition"
                      title="Remove"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 py-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-amber-400 dark:hover:border-amber-600 bg-white dark:bg-slate-800 transition text-slate-500 hover:text-amber-600"
                  >
                    <Upload className="w-6 h-6" />
                    <span className="text-xs font-bold">Upload payment screenshot</span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1"><ImageIcon className="w-3 h-3" /> JPG, PNG or WEBP</span>
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1.5">
                  Note <span className="text-slate-400 normal-case">(optional)</span>
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="Anything the admin should know about this payment"
                  className="w-full px-4 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 resize-none text-slate-900 dark:text-white"
                />
              </div>

              {/* Price Summary */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Total to send:</span>
                  <div className="text-[11px] text-slate-400 capitalize">{selectedPlan} subscription</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-black text-slate-900 dark:text-white">{priceDisplay}</div>
                  <span className="text-[10px] text-emerald-600 font-bold">Zero transaction fees</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={processing || !hasMomoNumber}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-600 hover:to-yellow-600 text-white font-extrabold text-sm rounded-xl shadow-lg shadow-amber-500/25 transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting your payment…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Submit payment for review</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400 pt-1">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  Reviewed by a real administrator
                </span>
                <span>•</span>
                <span>MTN MoMo</span>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Feature Comparison Table */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 dark:border-slate-700">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Free Student vs Premium Membership</h2>
          <p className="text-xs text-slate-500 mt-1">Review everything included in the {monthlyDisplay} / Month or {yearlyDisplay} / Year plan.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400">
                <th className="text-left p-2.5 sm:p-4 font-semibold">Feature / Privilege</th>
                <th className="text-center p-2.5 sm:p-4 font-semibold whitespace-nowrap">Free</th>
                <th className="text-center p-2.5 sm:p-4 font-semibold text-amber-600 whitespace-nowrap">Premium 🌟</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {[
                ['Browse verified housing, sales & marketplace', true, true],
                ['Save items to favorites list', true, true],
                ['Personal budget tracker & expense calculations', true, true],
                ['Add Housing listings (Renting)', false, true],
                ['List properties for Sale across Rwanda', false, true],
                ['List marketplace products & electronics', false, true],
                ['Post student opportunities, internships & roles', false, true],
                ['Create student communities & groups', false, true],
                ['Post & delete student services (tutoring, moving)', false, true],
                ['Delete your own listings & groups anytime', false, true],
                ['Fast-Track VIP Bank desk & doctor on-call care', false, true],
              ].map(([label, free, premium], i) => (
                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                  <td className="p-2.5 sm:p-4 text-slate-700 dark:text-slate-200 font-medium">{label}</td>
                  <td className="text-center p-2.5 sm:p-4">
                    {free ? <Check className="w-4 h-4 text-emerald-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                  </td>
                  <td className="text-center p-2.5 sm:p-4">
                    {premium ? <Check className="w-4 h-4 text-emerald-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* My Payment History */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-blue-600" />
              <span>My Payment History</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">All Premium MoMo payment submissions and their review status.</p>
          </div>
        </div>

        {paymentHistory.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No Premium payment submissions yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {paymentHistory.map((p) => {
              const badge = p.status === 'succeeded'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : p.status === 'pending'
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300';
              const statusLabel = p.status === 'succeeded' ? 'Approved' : p.status === 'pending' ? 'Pending Review' : (p.status || 'Rejected');
              return (
                <div key={p.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white capitalize">
                        {p.billing_cycle || 'monthly'} Premium Pass
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      MTN MoMo ({p.phone || '—'}) • {p.created_at ? new Date(p.created_at).toLocaleDateString() : ''}
                      {p.transaction_ref ? ` • Ref: ${p.transaction_ref}` : ''}
                    </p>
                    {p.rejection_reason && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                        Reason: {p.rejection_reason}
                      </p>
                    )}
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {Number(p.amount || 0).toLocaleString()} {p.currency || 'RWF'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Receipt / Pending-approval Modal */}
      {showReceiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5 border border-slate-100 dark:border-slate-700 shadow-2xl">
            {isPendingReceipt ? (
              <div className="w-14 h-14 mx-auto rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
                <Clock className="w-8 h-8" />
              </div>
            ) : (
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <Check className="w-8 h-8" />
              </div>
            )}

            <div className="text-center">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${isPendingReceipt ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' : 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'}`}>
                {isPendingReceipt ? 'Awaiting Admin Review' : 'Payment Successful'}
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-2">
                {isPendingReceipt ? 'Payment submitted ⏳' : "You're Now a Premium Member! 🎉"}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {isPendingReceipt
                  ? 'An administrator is reviewing your payment screenshot. You will be upgraded as soon as it is verified.'
                  : 'Official transaction receipt generated for your records.'}
              </p>
            </div>

            {isPendingReceipt && (
              <div className="p-4 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800 text-left space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Payment details
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] text-amber-700/80 dark:text-amber-500">Amount sent</div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">{lastPaymentInfo?.amount || priceDisplay}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-amber-700/80 dark:text-amber-500">Sent to</div>
                    <div className="text-sm font-extrabold font-mono text-slate-900 dark:text-white">
                      {lastPaymentInfo?.momoNumber || pendingMomo?.momo_number || momoDisplay || '—'}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-300 pt-1">
                  Keep an eye on your notifications — Premium unlocks automatically after the admin approves.
                </p>
              </div>
            )}

            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700 font-mono text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Reference:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {isPendingReceipt
                    ? (pendingMomo?.reference_id ? `SHR-MOMO-${String(pendingMomo.reference_id).slice(0, 8).toUpperCase()}` : 'SHR-MOMO-PENDING')
                    : (user?.subscription?.transaction_id || '—')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Plan:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 capitalize">{selectedPlan} Subscription</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{isPendingReceipt ? 'Amount Due:' : 'Amount Charged:'}</span>
                <span className="font-bold text-emerald-600">{priceDisplay}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payment Channel:</span>
                <span>MTN Mobile Money</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Date:</span>
                <span>{new Date().toLocaleDateString()}</span>
              </div>
            </div>

            <button
              onClick={() => setShowReceiptModal(false)}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition"
            >
              {isPendingReceipt ? 'Got it — I will wait for approval' : 'Start Using Premium Features Now'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
