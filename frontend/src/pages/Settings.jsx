import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from '../i18n/useTranslation';
import { LANGUAGES } from '../i18n/translations';
import api from '../utils/api';
import { uploadImages } from '../utils/upload';
import { useToast } from './Admin/components/AdminUI';
import {
  User,
  Settings as SettingsIcon,
  Sun,
  Moon,
  Globe,
  Bell,
  Lock,
  Save,
  CheckCircle,
  ShieldAlert,
  Camera,
  Loader2,
  Crown,
  Gift,
  ShieldCheck,
  CreditCard,
  ArrowRight
} from 'lucide-react';

export default function Settings() {
  const { user, updateUser, refreshUser, logout } = useAuth();
  const { theme, setTheme, fontSize, setFontSize } = useTheme();
  const { t, language, setLanguage } = useTranslation();
  const toast = useToast();

  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    university: user?.university || '',
    program: user?.program || '',
    year: user?.year || 'Y1',
    phone: user?.phone || '',
    city: user?.city || 'Kigali',
    country: user?.country || 'Rwanda',
    avatar: user?.avatar || '',
  });
  const avatarInputRef = useRef(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [notifications, setNotifications] = useState({
    push: true,
    email: true,
    momoAlerts: true,
    communityMessages: true,
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || '',
        email: user.email || '',
        university: user.university || '',
        program: user.program || '',
        year: user.year || 'Y1',
        phone: user.phone || '',
        city: user.city || 'Kigali',
        country: user.country || 'Rwanda',
        avatar: user.avatar || '',
      });
    }
  }, [user]);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const urls = await uploadImages([file]);
      if (urls[0]) {
        const nextAvatar = urls[0];
        setProfileData((prev) => ({ ...prev, avatar: nextAvatar }));
        await updateUser({ avatar: nextAvatar });
        setProfileSaved(true);
        setTimeout(() => setProfileSaved(false), 2500);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to upload photo');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUser(profileData);
      setProfileSaved(true);
      toast.success('Profile updated!');
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (err) {
      toast.error('Failed to save profile changes');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Settings & Preferences ⚙️</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Customize your student profile, website display theme, notifications, and language.
        </p>
      </div>

      {/* 1. Profile Editor */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Student Profile Information</h2>
              <p className="text-xs text-slate-400">Displayed on your dashboard card and listings</p>
            </div>
          </div>

          {profileSaved && (
            <span className="flex items-center gap-1.5 text-xs text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-full border border-emerald-200">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Saved Successfully</span>
            </span>
          )}
        </div>

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          {/* Profile Photo */}
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100 dark:border-slate-700/60">
            <div className="w-16 h-16 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-lg overflow-hidden shrink-0 ring-2 ring-blue-500/20">
              {profileData.avatar ? (
                <img src={profileData.avatar} alt={profileData.name} className="w-full h-full object-cover" />
              ) : (
                <span>{profileData.name ? profileData.name.slice(0, 2).toUpperCase() : 'ST'}</span>
              )}
            </div>
            <div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition disabled:opacity-50"
              >
                {uploadingAvatar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                <span>{uploadingAvatar ? 'Uploading…' : profileData.avatar ? 'Change Profile Photo' : 'Add Profile Photo'}</span>
              </button>
              <p className="text-[11px] text-slate-400 mt-1">JPG, PNG or WEBP shown on your student card.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={profileData.name}
                onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={profileData.email}
                className="w-full px-4 py-2.5 text-xs bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                University / Institution
              </label>
              <input
                type="text"
                value={profileData.university}
                onChange={(e) => setProfileData({ ...profileData, university: e.target.value })}
                placeholder="ULK, UR, AUCA, Kepler..."
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Program of Study
              </label>
              <input
                type="text"
                value={profileData.program}
                onChange={(e) => setProfileData({ ...profileData, program: e.target.value })}
                placeholder="Computer Science, Law..."
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Academic Year
              </label>
              <select
                value={profileData.year}
                onChange={(e) => setProfileData({ ...profileData, year: e.target.value })}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              >
                <option value="Y1">Year 1 (Freshman)</option>
                <option value="Y2">Year 2 (Sophomore)</option>
                <option value="Y3">Year 3 (Junior)</option>
                <option value="Y4">Year 4 (Senior)</option>
                <option value="Masters">Masters Student</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Phone Number / MoMo
              </label>
              <input
                type="text"
                value={profileData.phone}
                onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                placeholder="+250 788 123 456"
                className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Country
              </label>
              <select
                value={profileData.country}
                onChange={(e) => setProfileData({ ...profileData, country: e.target.value })}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
              >
                {[
                  'Rwanda', 'Kenya', 'Uganda', 'Tanzania', 'Burundi',
                  'Democratic Republic of the Congo', 'Ethiopia', 'Ghana', 'Nigeria',
                  'South Africa', 'Egypt', 'Morocco', 'Senegal', 'Cameroon', 'Zambia',
                  'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany',
                  'France', 'India', 'China', 'Japan', 'Other'
                ].map((country) => (
                  <option key={country} value={country}>{country}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Campus City / Residence
            </label>
            <input
              type="text"
              value={profileData.city}
              onChange={(e) => setProfileData({ ...profileData, city: e.target.value })}
              placeholder="Kigali, Huye, Musanze..."
              className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{savingProfile ? 'Saving...' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Account & Membership Links */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Account, Billing &amp; Verification</h2>
          <p className="text-xs text-slate-400">Manage your student ID badge, Premium pass, referrals, and transactions</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { to: '/verification', title: 'Verification', desc: user?.verification?.type ? `Verified ${user.verification.type}` : 'Verify student, seller or agent badge', icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/30' },
            { to: '/premium', title: 'Premium & Payments', desc: 'Upgrade, pay in RWF & view history', icon: Crown, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/30' },
            { to: '/referrals', title: 'Refer & Earn', desc: 'Get 3 days of Premium for free', icon: Gift, color: 'text-pink-500', bg: 'bg-pink-50 dark:bg-pink-900/30' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/80 hover:border-blue-300 dark:hover:border-blue-700 transition group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2 rounded-xl ${item.bg} ${item.color} shrink-0`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 dark:text-white">{item.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{item.desc}</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
              </Link>
            );
          })}
        </div>
      </div>

      {/* 2. Theme & Appearance */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Theme & Display Styling</h2>
            <p className="text-xs text-slate-400">Switch between light or dark mode and set text sizing</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
          {/* Theme selector */}
          <div>
            <span className="block text-xs font-bold uppercase text-slate-500 mb-2">Color Theme</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                  theme === 'light'
                    ? 'border-blue-600 bg-blue-50 text-blue-600'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Light Mode</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                  theme === 'dark'
                    ? 'border-blue-600 bg-slate-900 text-white shadow-inner'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Moon className="w-4 h-4 text-blue-400" />
                <span>Dark Mode</span>
              </button>
            </div>
          </div>

          {/* Font Size selector */}
          <div>
            <span className="block text-xs font-bold uppercase text-slate-500 mb-2">Word / Font Size</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'small', label: 'Compact' },
                { id: 'medium', label: 'Default' },
                { id: 'large', label: 'Large' },
              ].map((size) => (
                <button
                  key={size.id}
                  type="button"
                  onClick={() => setFontSize(size.id)}
                  className={`p-3 rounded-2xl border text-xs font-bold transition text-center ${
                    fontSize === size.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/40 text-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {size.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Language */}
      <div data-i18n-skip className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{t('Display Language')}</h2>
            <p className="text-xs text-slate-400">{t('Choose the language used across the website.')}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => setLanguage(lang.code)}
              className={`p-4 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 transition ${
                language === lang.code
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/40 text-blue-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/40'
              }`}
            >
              <span className="text-2xl leading-none">{lang.flag}</span>
              <span>{lang.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 4. Notifications */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Notification Preferences</h2>
            <p className="text-xs text-slate-400">Manage what alerts you receive</p>
          </div>
        </div>

        <div className="space-y-3 pt-2 text-xs">
          {[
            { key: 'push', title: 'Push Alerts on New Listings', desc: 'Notify me when houses match my criteria' },
            { key: 'communityMessages', title: 'Community Group Messages', desc: 'Get updates from study groups' },
            { key: 'momoAlerts', title: 'Budget MoMo Expense Reminders', desc: 'Prompt me to categorize new transfers' },
            { key: 'email', title: 'Email Digest', desc: 'Receive weekly internships and opportunity updates' },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700/80"
            >
              <div>
                <h4 className="font-bold text-slate-800 dark:text-white">{item.title}</h4>
                <p className="text-slate-400 text-[11px] mt-0.5">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={notifications[item.key]}
                onChange={() => setNotifications({ ...notifications, [item.key]: !notifications[item.key] })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>
      {/* 5. Security & Account */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Security & Password</h2>
            <p className="text-xs text-slate-400">Change your student login password</p>
          </div>
        </div>

        <ChangePasswordForm hasPassword={user?.hasPassword !== false} onUpdated={refreshUser} />
      </div>

      {/* 6. Danger Zone */}
      <div className="bg-rose-50/50 dark:bg-rose-950/20 rounded-3xl p-6 border border-rose-200 dark:border-rose-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">Sign Out of All Sessions</h3>
          <p className="text-xs text-rose-600/80 dark:text-rose-400/80 mt-0.5">
            Clear saved session tokens and return to the login screen.
          </p>
        </div>
        <button
          onClick={() => {
            logout();
            window.location.href = '/login';
          }}
          className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-sm self-start sm:self-auto"
        >
          Logout Account
        </button>
      </div>
    </div>
  );
}

function ChangePasswordForm({ hasPassword = true, onUpdated }) {
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [statusMsg, setStatusMsg] = useState({ text: '', isError: false });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPw.length < 8 || !/[A-Za-z]/.test(newPw) || !/[0-9]/.test(newPw)) {
      return setStatusMsg({
        text: 'Password must be at least 8 characters and include at least one letter and one number.',
        isError: true,
      });
    }
    setLoading(true);
    setStatusMsg({ text: '', isError: false });
    try {
      const payload = hasPassword
        ? { currentPassword: currentPw, newPassword: newPw }
        : { newPassword: newPw };
      const res = await api.put('/auth/change-password', payload);
      if (res.data.success) {
        setStatusMsg({ text: hasPassword ? 'Password changed successfully!' : 'Password set successfully!', isError: false });
        setCurrentPw('');
        setNewPw('');
        if (onUpdated) onUpdated();
      }
    } catch (err) {
      setStatusMsg({
        text: err.response?.data?.error || 'Failed to update password',
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      {statusMsg.text && (
        <div
          className={`p-3 text-xs rounded-xl ${
            statusMsg.isError ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {!hasPassword && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your account uses Google Sign-In. Set a password below if you also want to sign in with email and password.
        </p>
      )}

      {hasPassword && (
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Current Password
          </label>
          <input
            type="password"
            required
            value={currentPw}
            onChange={(e) => setCurrentPw(e.target.value)}
            placeholder="••••••••"
            className="w-full px-4 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
          New Password (min 8 characters, letter &amp; number)
        </label>
        <input
          type="password"
          required
          value={newPw}
          onChange={(e) => setNewPw(e.target.value)}
          placeholder="••••••••"
          className="w-full px-4 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="px-5 py-2.5 bg-slate-900 dark:bg-slate-700 text-white rounded-xl text-xs font-bold hover:bg-black transition disabled:opacity-50"
      >
        {loading ? 'Updating...' : hasPassword ? 'Update Password' : 'Set Password'}
      </button>
    </form>
  );
}
