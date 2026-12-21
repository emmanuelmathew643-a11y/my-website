import React, { useState, useEffect, useCallback } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Admin/components/AdminUI';
import {
  Gift,
  Copy,
  Check,
  Users,
  Clock,
  Crown,
  Link2,
  Share2,
  Sparkles,
  Loader2,
  UserPlus,
  CalendarCheck,
  ArrowRight,
  Send,
  Zap,
  HelpCircle,
  MessageCircle,
  Mail,
  Flame,
  CheckCircle2,
  Circle,
  Wallet,
  Target,
  Coins
} from 'lucide-react';

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// Developer-only shortcut buttons are never shown on the live site.
const SHOW_DEV_TOOLS = import.meta.env.DEV;

function StatCard({ icon: Icon, label, value, subtext, tint }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">{label}</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white leading-tight">{value}</p>
          {subtext && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtext}</p>}
        </div>
      </div>
    </div>
  );
}

export default function Referrals() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState(null);

  const loadReferrals = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await api.get('/referrals/me');
      if (res.data.success) {
        setData(res.data.data);
      } else {
        setError(res.data.error || 'Failed to load referral details');
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to load referral details');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const copy = async (value, field) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopiedField((current) => (current === field ? null : current)), 2000);
    } catch {
      toast.error('Could not copy automatically. Please copy manually.');
    }
  };

  const shareLink = data?.share_link || (data?.referral_code ? `${window.location.origin}/register?ref=${data.referral_code}` : '');
  const referralCode = data?.referral_code || '';
  const stats = data?.stats;

  // Social sharing handlers
  const shareText = `Hey! Join me on Student Hub Rwanda to find student housing, marketplace deals, internships, and student tools. Sign up using my referral link: ${shareLink}`;

  const shareWhatsApp = () => {
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank');
  };

  const shareTwitter = () => {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank');
  };

  const shareEmail = () => {
    const subject = encodeURIComponent('Join Student Hub Rwanda');
    const body = encodeURIComponent(shareText);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  // Dev simulation helpers
  const handleSimulateDay = async (referralId) => {
    setActionLoading(true);
    try {
      const res = await api.post('/referrals/simulate-day', { referral_id: referralId });
      toast.success(res.data.message || '1-day website activity simulated!');
      await loadReferrals(true);
      if (refreshUser) refreshUser();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Simulation failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSimulateSubReferral = async (referralId) => {
    setActionLoading(true);
    try {
      const res = await api.post('/referrals/simulate-sub-referral', { referral_id: referralId });
      toast.success(res.data.message || 'Friend referral simulated!');
      await loadReferrals(true);
      if (refreshUser) refreshUser();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Simulation failed');
    } finally {
      setActionLoading(false);
    }
  };

  const isUserPremium = data?.is_premium ?? (user?.subscription?.plan === 'premium');
  const premiumExpiry = user?.subscription?.expires_at ? formatDate(user.subscription.expires_at) : null;
  const goal = data?.premium_goal;
  const walletBalance = data?.wallet?.balance || 0;
  const goalTarget = goal?.required_referrals || 6;
  const goalSubTarget = goal?.required_sub_referrals || 2;
  const goalBonus = goal?.bonus_rwf || 1000;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white p-6 sm:p-8 shadow-xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-pink-200 text-xs font-bold uppercase tracking-wider">
              <Gift className="w-3.5 h-3.5" />
              {isUserPremium ? 'Premium Referral Bonus' : 'Refer & Earn Free Premium'}
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
              {isUserPremium
                ? `Refer ${goalTarget} Friends and Earn ${goalBonus.toLocaleString()} RWF!`
                : 'Get 3 Days of Free Premium for Every Friend You Refer!'}
            </h1>
            {isUserPremium ? (
              <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
                Invite {goalTarget} students. Each one must create an account, use the website for 1 day, and refer {goalSubTarget} other students. Once all of them complete,{' '}
                <span className="font-extrabold text-white underline decoration-pink-400 decoration-2">{goalBonus.toLocaleString()} RWF</span> is added to your wallet.
              </p>
            ) : (
              <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
                Invite students from your campus. When your friend creates an account, uses the website for 1 day, and refers another student, you unlock{' '}
                <span className="font-extrabold text-white underline decoration-pink-400 decoration-2">3 Days of Premium for free</span>!
              </p>
            )}
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 md:p-5 shrink-0 flex flex-col items-center justify-center text-center sm:min-w-[200px]">
            <Crown className="w-8 h-8 text-amber-300 mb-1" />
            <p className="text-xs uppercase font-extrabold text-blue-200">Your Plan</p>
            <p className="text-lg font-black text-white capitalize">{isUserPremium ? 'Premium Active' : 'Free Student'}</p>
            {isUserPremium && premiumExpiry && (
              <span className="text-[11px] text-amber-200 font-semibold mt-0.5">Expires: {premiumExpiry}</span>
            )}
            {isUserPremium && (
              <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-200">
                <Wallet className="w-3.5 h-3.5" /> Wallet: {walletBalance.toLocaleString()} RWF
              </span>
            )}
            {!isUserPremium && (
              <span className="text-[11px] text-blue-200 font-medium mt-0.5">Invite friends to unlock free days</span>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading your referral rewards...</p>
        </div>
      ) : error ? (
        <div className="p-4 text-sm text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-400 rounded-2xl border border-red-200 dark:border-red-900/50">
          {error}
        </div>
      ) : (
        <>
          {/* Stats Bar */}
          {isUserPremium ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                icon={Users}
                label="Friends Invited"
                value={stats?.total || 0}
                subtext={`Goal: ${goalTarget} students`}
                tint="bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
              />
              <StatCard
                icon={Target}
                label="Goal Progress"
                value={`${goal?.qualified_count || 0}/${goalTarget}`}
                subtext="Fully qualified referrals"
                tint="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
              />
              <StatCard
                icon={Clock}
                label="In Progress"
                value={stats?.pending || 0}
                subtext={`Awaiting 1-day or ${goalSubTarget} invites`}
                tint="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
              />
              <StatCard
                icon={Wallet}
                label="Wallet Balance"
                value={`${walletBalance.toLocaleString()}`}
                subtext="RWF earned from referrals"
                tint="bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                icon={Users}
                label="Friends Invited"
                value={stats?.total || 0}
                subtext="Total student invites"
                tint="bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
              />
              <StatCard
                icon={Crown}
                label="Fully Qualified"
                value={stats?.qualified || 0}
                subtext="Completed all 3 steps"
                tint="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
              />
              <StatCard
                icon={Clock}
                label="In Progress"
                value={stats?.pending || 0}
                subtext="Awaiting 1-day or referral"
                tint="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
              />
              <StatCard
                icon={Sparkles}
                label="Free Days Earned"
                value={`+${stats?.days_earned || 0}`}
                subtext="Stackable Premium days"
                tint="bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"
              />
            </div>
          )}

          {/* Premium bonus progress */}
          {isUserPremium && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Coins className="w-5 h-5 text-amber-500" />
                    {goal?.paid ? 'Bonus Earned' : `Your ${goalBonus.toLocaleString()} RWF Bonus`}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {goal?.paid
                      ? `Added to your wallet on ${formatDate(goal.paid_at)}.`
                      : `Refer ${goalTarget} students who each create an account, stay 1 day, and invite ${goalSubTarget} friends.`}
                  </p>
                </div>
                <span className={`text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full ${
                  goal?.paid
                    ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                    : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400'
                }`}>
                  {goal?.paid ? 'Rewarded' : `${goal?.qualified_count || 0}/${goalTarget} completed`}
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-900/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round(((goal?.qualified_count || 0) / goalTarget) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Share Box & Social Buttons */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-blue-600" />
                  Your Exclusive Referral Link &amp; Code
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Share with fellow university students across ULK, UR, AUCA, ALU, and beyond.
                </p>
              </div>

              {/* Social buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={shareWhatsApp}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-sm transition"
                  title="Share on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={shareEmail}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 transition"
                  title="Share via Email"
                >
                  <Mail className="w-4 h-4" />
                  Email
                </button>
                <button
                  type="button"
                  onClick={shareTwitter}
                  className="p-2 rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 transition"
                  title="Share on X (Twitter)"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Code */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Your Referral Code
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-xl font-black text-blue-600 tracking-widest text-center">
                    {referralCode}
                  </div>
                  <button
                    type="button"
                    onClick={() => copy(referralCode, 'code')}
                    className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm"
                  >
                    {copiedField === 'code' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedField === 'code' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              {/* Link */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Direct Sign-Up Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareLink}
                    className="flex-1 px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 truncate font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => copy(shareLink, 'link')}
                    className="h-11 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-sm"
                  >
                    {copiedField === 'link' ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                    {copiedField === 'link' ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* How Qualification Works (The 3 Exact Conditions) */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Flame className="w-5 h-5 text-amber-500" />
                  {isUserPremium
                    ? `How to Unlock Your ${goalBonus.toLocaleString()} RWF Bonus`
                    : 'How to Unlock Your 3 Days of Free Premium'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isUserPremium
                    ? `Refer ${goalTarget} students — each must satisfy these three milestones:`
                    : 'Your friend must satisfy three simple milestones:'}
                </p>
              </div>
              <span className="text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                {isUserPremium ? `Reward: ${goalBonus.toLocaleString()} RWF` : 'Reward: 3 Days Premium'}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 pt-2">
              {/* Step 1 */}
              <div className="relative p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50/50 dark:from-slate-900/60 dark:to-slate-800 border border-blue-100 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-sm">
                    1
                  </div>
                  <UserPlus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Create an Account</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Your friend registers on Student Hub Rwanda using your referral code or direct invite link.
                </p>
              </div>

              {/* Step 2 */}
              <div className="relative p-5 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/50 dark:from-slate-900/60 dark:to-slate-800 border border-amber-100 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-sm">
                    2
                  </div>
                  <Clock className="w-5 h-5 text-amber-500" />
                </div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">Use for One Day</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  They stay active and explore housing, marketplace items, or services for at least 1 day.
                </p>
              </div>

              {/* Step 3 */}
              <div className="relative p-5 rounded-2xl bg-gradient-to-br from-purple-50 to-pink-50/50 dark:from-slate-900/60 dark:to-slate-800 border border-purple-100 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-black text-sm">
                    3
                  </div>
                  <Users className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {isUserPremium ? `Refer ${goalSubTarget} People` : 'Refer Another Person'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isUserPremium
                    ? `They share their code and successfully invite ${goalSubTarget} other students to the platform.`
                    : 'They share their code and successfully invite at least 1 other student to the platform.'}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Sparkles className="w-6 h-6 text-yellow-200 shrink-0" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">Automatic Activation</p>
                  <p className="text-sm font-black">
                    {isUserPremium
                      ? `Complete these milestones for ${goalTarget} students and ${goalBonus.toLocaleString()} RWF is added to your wallet automatically!`
                      : 'Once all 3 conditions are satisfied, 3 days of Premium are added automatically!'}
                  </p>
                </div>
              </div>
              <span className="hidden sm:inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-white text-emerald-800 shrink-0">
                {isUserPremium ? 'One-time Bonus' : 'Unlimited Stacking'}
              </span>
            </div>
          </div>

          {/* If the current user was referred by someone */}
          {data?.my_invitation && (
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-slate-900 dark:to-slate-800/80 rounded-3xl p-6 border border-indigo-100 dark:border-indigo-900/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-indigo-600 text-white">
                      Your Referral Quest
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Referred by <strong className="text-slate-800 dark:text-white">{data.my_invitation.referrer_name}</strong>
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Help your referrer unlock their reward &amp; unlock your own!
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300 pt-2">
                    <span className="flex items-center gap-1.5 text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" /> 1. Account Created
                    </span>
                    <span className={`flex items-center gap-1.5 ${data.my_invitation.used_one_day ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {data.my_invitation.used_one_day ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                      2. 1-Day Usage ({data.my_invitation.used_one_day ? 'Completed' : 'In Progress'})
                    </span>
                    <span className={`flex items-center gap-1.5 ${data.my_invitation.has_referred_another ? 'text-emerald-600' : 'text-slate-500'}`}>
                      {data.my_invitation.has_referred_another ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                      3. Referred {(data.my_invitation.required_sub_referrals || 1) > 1 ? `${data.my_invitation.required_sub_referrals} Friends` : '1 Friend'} ({data.my_invitation.my_referrals_count}/{data.my_invitation.required_sub_referrals || 1})
                    </span>
                  </div>
                </div>

                {SHOW_DEV_TOOLS && !data.my_invitation.used_one_day && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleSimulateDay()}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shrink-0 transition flex items-center gap-1.5 shadow-sm"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Simulate 1-Day Usage
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Invited Students Table */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" />
                  Students You Invited ({stats?.total || 0})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isUserPremium
                    ? 'Track the 3-step progress of each student you invited to unlock your 1,000 RWF bonus.'
                    : 'Track the 3-step progress of each student you invited to unlock your 3 days of Premium.'}
                </p>
              </div>

              <button
                type="button"
                onClick={loadReferrals}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 self-start sm:self-auto"
              >
                Refresh status ↻
              </button>
            </div>

            {(!data?.referrals || data.referrals.length === 0) ? (
              <div className="py-16 text-center px-6">
                <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-slate-900/60 flex items-center justify-center mx-auto mb-3 text-blue-600">
                  <UserPlus className="w-8 h-8" />
                </div>
                <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100">You haven&apos;t invited anyone yet</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  {isUserPremium
                    ? 'Copy your referral code or link above and send it to your fellow students on WhatsApp or campus groups to start earning your 1,000 RWF bonus!'
                    : 'Copy your referral code or link above and send it to your fellow students on WhatsApp or campus groups to start earning free Premium days!'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {data.referrals.map((r) => {
                  const qualified = r.status === 'qualified';
                  const c = r.criteria || {};
                  return (
                    <div key={r.id} className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 hover:bg-slate-50/50 dark:hover:bg-slate-900/20 transition">
                      {/* User Info */}
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-black text-sm shrink-0 shadow-sm">
                          {(r.name || 'S').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{r.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {r.university ? `${r.university} • ` : ''}{r.email}
                          </p>
                          <span className="text-[11px] text-slate-400 font-medium">
                            Joined {formatDate(r.joined_at)}
                          </span>
                        </div>
                      </div>

                      {/* 3-Step Milestone Checklist */}
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* Step 1: Account */}
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700 flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">1. Account Created</p>
                            <p className="text-[10px] text-slate-400">Registered with code</p>
                          </div>
                        </div>

                        {/* Step 2: 1-Day Usage */}
                        <div className={`p-3 rounded-xl border flex items-center gap-2.5 ${
                          c.used_one_day
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                            : 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40'
                        }`}>
                          {c.used_one_day ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-500 shrink-0 animate-pulse" />
                          )}
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">2. Used for 1 Day</p>
                            <p className="text-[10px] text-slate-500">
                              {c.used_one_day ? 'Completed (24h+ active)' : `${c.hours_remaining || 24}h remaining`}
                            </p>
                          </div>
                        </div>

                        {/* Step 3: Referred Another Person */}
                        <div className={`p-3 rounded-xl border flex items-center gap-2.5 ${
                          c.has_referred_another
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                            : 'bg-purple-50/60 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800/40'
                        }`}>
                          {c.has_referred_another ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <Users className="w-4 h-4 text-purple-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                              3. Referred {(c.required_sub_referrals || 1) > 1 ? `${c.required_sub_referrals} Friends` : 'Another'}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {c.has_referred_another
                                ? `Completed (${c.sub_referrals_count} referred)`
                                : `${c.sub_referrals_count}/${c.required_sub_referrals || 1} invited`}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Status / Quick Actions */}
                      <div className="flex flex-col sm:flex-row lg:flex-col items-end justify-center gap-2 min-w-[180px]">
                        {qualified ? (
                          <div className="text-right">
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <Crown className="w-3.5 h-3.5" />
                              {r.reward_type === 'premium_bonus' ? 'Qualified · Goal Counted' : `Qualified · +${r.reward_days} Days`}
                            </span>
                            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                              {r.reward_type === 'premium_bonus'
                                ? `Counts toward your ${goalBonus.toLocaleString()} RWF bonus`
                                : `Premium awarded ${formatDate(r.rewarded_at)}`}
                            </p>
                          </div>
                        ) : (
                          <div className="w-full flex flex-col items-end gap-1.5">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              <Clock className="w-3.5 h-3.5" /> In Progress ({c.steps_completed || 1}/3 steps)
                            </span>

                            {/* Simulation buttons to immediately verify flow (dev only) */}
                            {SHOW_DEV_TOOLS && (
                            <div className="flex items-center gap-1.5 mt-1">
                              {!c.used_one_day && (
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => handleSimulateDay(r.id)}
                                  className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/50 transition"
                                  title="Dev testing: simulate 24-hour website usage"
                                >
                                  ⚡ Test 1-Day
                                </button>
                              )}
                              {!c.has_referred_another && (
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => handleSimulateSubReferral(r.id)}
                                  className="text-[10px] font-bold px-2 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-700/50 transition"
                                  title="Dev testing: simulate referee referring someone"
                                >
                                  ⚡ Test Referral
                                </button>
                              )}
                            </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
