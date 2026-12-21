import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useTranslation } from '../../i18n/useTranslation';
import LanguageSwitcher from '../LanguageSwitcher';
import {
  Search,
  Bell,
  Clock,
  Sun,
  Moon,
  Menu,
  ChevronDown,
  User as UserIcon,
  Settings,
  LogOut,
  ShieldCheck,
  GraduationCap,
  Tag,
  Building2,
  CreditCard,
  Crown,
  Gift
} from 'lucide-react';

const verificationMeta = {
  student: { label: 'Student', icon: GraduationCap, color: 'text-blue-600', bg: 'bg-blue-100 dark:bg-blue-900/40' },
  seller: { label: 'Seller', icon: Tag, color: 'text-orange-600', bg: 'bg-orange-100 dark:bg-orange-900/40' },
  agent: { label: 'Agent', icon: Building2, color: 'text-purple-600', bg: 'bg-purple-100 dark:bg-purple-900/40' },
};

export default function Header({ setMobileOpen }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsList, setNotificationsList] = useState([]);

  const unreadCount = notificationsList.filter(n => n.unread).length;

  const markAllRead = () => {
    setNotificationsList(prev => prev.map(n => ({ ...n, unread: false })));
  };

  const formatWhen = (value) => {
    if (!value) return '';
    const d = new Date(value);
    return Number.isNaN(d.getTime())
      ? ''
      : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const [settingsRes, oppsRes] = await Promise.allSettled([
          api.get('/settings/public'),
          api.get('/opportunities')
        ]);
        const items = [];
        if (settingsRes.status === 'fulfilled' && settingsRes.value.data.data) {
          (settingsRes.value.data.data.announcements || []).forEach((a) => {
            items.push({
              id: `announcement-${a.id}`,
              title: a.title,
              desc: a.content,
              time: formatWhen(a.published_at),
              unread: true,
              link: `/announcements?id=${encodeURIComponent(a.id)}`
            });
          });
        }
        const opp = oppsRes.status === 'fulfilled' ? oppsRes.value.data.data?.[0] : null;
        if (opp && opp.deadline) {
          items.push({
            id: `opportunity-${opp.id}`,
            title: 'Upcoming opportunity deadline',
            desc: `${opp.title || 'Opportunity'}${opp.company ? ` at ${opp.company}` : ''} closes ${formatWhen(opp.deadline)}.`,
            time: formatWhen(opp.deadline),
            unread: true,
            link: `/opportunities/${opp.id}`
          });
        }
        setNotificationsList(items);
      } catch (err) {
        console.error('Error loading notifications', err);
      }
    };
    loadNotifications();
  }, []);

  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setMobileSearchOpen(false);
    navigate(`/housing?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      <div className="flex items-center justify-between h-16 sm:h-20 px-3 sm:px-6 lg:px-8 gap-2">
        {/* Left: Mobile hamburger + Brand (mobile) + Search bar (tablet/desktop) */}
        <div className="flex items-center gap-2.5 sm:gap-4 flex-1 min-w-0 max-w-2xl">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-1 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden shrink-0"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Compact Mobile Brand Title */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex md:hidden items-center gap-2 min-w-0 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <GraduationCap className="w-4 h-4" />
            </div>
            <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
              Student Hub
            </span>
          </button>

          {/* Tablet / Desktop Search */}
          <form onSubmit={handleSearchSubmit} className="hidden md:block relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search housing...')}
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-100/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 placeholder-slate-400 rounded-full border border-transparent focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all shadow-inner"
            />
          </form>
        </div>

        {/* Right Action Icons & User Profile */}
        <div className="flex items-center gap-1 sm:gap-2.5 lg:gap-4 shrink-0">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            className={`md:hidden p-2 rounded-full transition-colors ${
              mobileSearchOpen
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            aria-label="Toggle search"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => {
                setProfileDropdownOpen(false);
                setNotificationsOpen(!notificationsOpen);
              }}
              className="relative p-2 sm:p-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
              title={t('Notifications')}
              aria-label={t('Notifications')}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-900">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {notificationsOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setNotificationsOpen(false)}
                />
                <div className="fixed inset-x-3 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-96 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 py-3 z-30 animate-in fade-in zoom-in-95 duration-100">
                  <div className="flex items-center justify-between px-4 pb-2 border-b border-slate-100 dark:border-slate-700">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-blue-600" />
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t('Notifications')}</h4>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-[11px] text-blue-600 hover:underline font-semibold"
                      >
                        {t('Mark all as read')}
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-700/60 max-h-72 overflow-y-auto">
                    {notificationsList.length === 0 ? (
                      <div className="p-6 text-center">
                        <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                        <p className="text-xs text-slate-400">{t("You're all caught up. No new notifications.")}</p>
                      </div>
                    ) : (
                      notificationsList.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            setNotificationsOpen(false);
                            navigate(n.link);
                          }}
                          className={`p-3 hover:bg-slate-50 dark:hover:bg-slate-750 cursor-pointer transition-colors ${
                            n.unread ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug">
                              {n.title}
                            </h5>
                            <span className="text-[10px] text-slate-400 shrink-0">{n.time}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {n.desc}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="pt-2 px-3 border-t border-slate-100 dark:border-slate-700 text-center">
                    <button
                      onClick={() => {
                        setNotificationsOpen(false);
                        navigate('/settings');
                      }}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      {t('Notification Settings →')}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Recent / History (desktop/tablet) */}
          <button
            onClick={() => navigate('/favorites')}
            className="hidden sm:inline-flex relative p-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            title={t('Recent Activity')}
          >
            <Clock className="w-5 h-5" />
          </button>

          {/* Language Switcher */}
          <LanguageSwitcher />

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 sm:p-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            title={t('Toggle Light/Dark Theme')}
            aria-label={t('Toggle Light/Dark Theme')}
          >
            {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
          </button>

          <div className="h-7 w-[1px] bg-slate-200 dark:bg-slate-800 hidden sm:block" />

          {/* User Pill / Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setNotificationsOpen(false);
                setProfileDropdownOpen(!profileDropdownOpen);
              }}
              className="flex items-center gap-2 sm:gap-3 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none"
              aria-label="Open profile menu"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-blue-600 text-white font-semibold flex items-center justify-center text-xs sm:text-sm shadow-sm ring-2 ring-blue-500/30 overflow-hidden shrink-0">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <span>{user?.name ? user.name.slice(0, 2).toUpperCase() : 'ST'}</span>
                )}
              </div>
              <div className="hidden md:block text-left mr-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight">
                    {user?.name || t('Student')}
                  </span>
                  {user?.verification?.type && verificationMeta[user.verification.type] && (
                    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${verificationMeta[user.verification.type].bg} ${verificationMeta[user.verification.type].color}`} title={`Verified ${verificationMeta[user.verification.type].label}`}>
                      <ShieldCheck className="w-2.5 h-2.5" />
                      {verificationMeta[user.verification.type].label}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {user?.university || t('Add your university')}
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400 hidden sm:block" />
            </button>

            {profileDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setProfileDropdownOpen(false)}
                />
                <div className="fixed inset-x-3 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-60 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-700 py-2 z-30 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-700">
                    <p className="text-xs text-slate-400">{t('Signed in as')}</p>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {user?.email || 'Signed in'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      navigate('/settings');
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-left"
                  >
                    <UserIcon className="w-4 h-4 text-slate-400" />
                    <span>{t('My Profile')}</span>
                  </button>
                  <button
                    onClick={() => {
                      navigate('/settings');
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-left"
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>{t('Settings')}</span>
                  </button>
                  <button
                    onClick={() => {
                      navigate('/premium');
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-left"
                  >
                    <Crown className="w-4 h-4 text-amber-500" />
                    <span>{t('Premium & Payments')}</span>
                  </button>
                  <button
                    onClick={() => {
                      navigate('/verification');
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-left"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>{t('Verification')}</span>
                    {user?.verification?.type && (
                      <span className="ml-auto text-[10px] font-bold text-emerald-600">
                        {verificationMeta[user.verification.type]?.label}
                      </span>
                    )}
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                  <button
                    onClick={() => {
                      navigate('/referrals');
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors text-left"
                  >
                    <Gift className="w-4 h-4 text-pink-500" />
                    <span>{t('Refer & Earn')}</span>
                    <span className="ml-auto text-[10px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-sm">
                      3 Days Free
                    </span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                  <button
                    onClick={() => {
                      handleLogout();
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t('Logout')}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <form onSubmit={handleSearchSubmit} className="relative flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Search housing...')}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 rounded-xl border border-transparent focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-blue-600 text-white text-xs font-bold rounded-xl shrink-0"
            >
              Go
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
