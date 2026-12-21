import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { useTranslation } from '../../i18n/useTranslation';
import {
  Home,
  Building,
  ShoppingCart,
  Wallet,
  Users,
  Briefcase,
  Award,
  Calendar,
  Heart,
  X,
  GraduationCap
} from 'lucide-react';

// Keep the phone menu short. Account-level destinations (Payment, Verification,
// Premium, Referrals, Settings) live in the profile menu / Settings page.
const navItems = [
  { name: 'Home', path: '/', icon: Home },
  { name: 'Housing', path: '/housing', icon: Building },
  { name: 'Marketplace', path: '/marketplace', icon: ShoppingCart },
  { name: 'Budgeting', path: '/budgeting', icon: Wallet },
  { name: 'Community', path: '/community', icon: Users },
  { name: 'Services', path: '/services', icon: Briefcase },
  { name: 'Opportunities', path: '/opportunities', icon: Award },
  { name: 'Events', path: '/events', icon: Calendar },
  { name: 'Saved', path: '/favorites', icon: Heart },
];

export default function Sidebar({ mobileOpen, setMobileOpen }) {
  const { siteName, supportEmail, supportPhone } = useSettings();
  const { t } = useTranslation();

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-gradient-to-b from-[#0f1d3a] to-[#0a1628] text-white flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-6 py-6 border-b border-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight tracking-tight text-white flex items-center gap-1.5">
                {siteName || 'Student Hub Rwanda'}
              </h1>
              <p className="text-[10px] text-blue-400 font-medium">{t('Live • Learn • Grow')}</p>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white p-1 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="flex-1 truncate">{t(item.name)}</span>
                {item.badge && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-sm shrink-0">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Rwanda Footer Badge + Support contact (from Admin → Settings) */}
        <div className="p-4 mx-4 mb-4 rounded-xl bg-slate-900/60 border border-slate-800/80 space-y-3">
          <div className="flex items-center gap-3">
            <div className="text-2xl select-none">🇷🇼</div>
            <div>
              <div className="text-xs font-semibold text-white">{t('Rwanda')}</div>
              <div className="text-[11px] text-slate-400 leading-snug">{t('A safe place for your dreams')}</div>
            </div>
          </div>
          {(supportEmail || supportPhone) && (
            <div className="pt-2 border-t border-slate-800/80 space-y-0.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">{t('Need help?')}</div>
              {supportEmail && (
                <a href={`mailto:${supportEmail}`} className="block text-[11px] text-blue-400 hover:text-blue-300 truncate">
                  {supportEmail}
                </a>
              )}
              {supportPhone && (
                <a href={`tel:${supportPhone}`} className="block text-[11px] text-blue-400 hover:text-blue-300 truncate">
                  {supportPhone}
                </a>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
