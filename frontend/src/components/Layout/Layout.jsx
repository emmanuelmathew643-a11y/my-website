import React, { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { useSettings } from '../../context/SettingsContext';
import {
  Megaphone,
  Wrench,
  X,
  Home,
  Building,
  ShoppingCart,
  Wallet,
  Menu
} from 'lucide-react';

const mobileTabItems = [
  { name: 'Home', path: '/', icon: Home, end: true },
  { name: 'Housing', path: '/housing', icon: Building },
  { name: 'Market', path: '/marketplace', icon: ShoppingCart },
  { name: 'Budget', path: '/budgeting', icon: Wallet },
];

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { announcement, showAnnouncement, maintenanceMode } = useSettings();
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const showBanner = showAnnouncement && !!announcement && !bannerDismissed;

  return (
    <div className="min-h-screen bg-[#f0f4f8] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex transition-colors duration-200 overflow-x-hidden">
      {/* Sidebar navigation */}
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Header setMobileOpen={setMobileOpen} />

        {/* Global maintenance notice (controlled from Admin → Settings) */}
        {maintenanceMode && (
          <div className="flex items-start sm:items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 bg-amber-500 text-white text-xs sm:text-sm font-medium">
            <Wrench className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
            <span>Student Hub Rwanda is currently under maintenance. Some features may be temporarily unavailable.</span>
          </div>
        )}

        {/* Global announcement banner (controlled from Admin → Settings) */}
        {showBanner && (
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3 bg-blue-600 text-white text-xs sm:text-sm shadow-sm">
            <Megaphone className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
            <p className="flex-1 leading-snug">{announcement}</p>
            <button
              onClick={() => setBannerDismissed(true)}
              className="p-1 rounded-lg hover:bg-white/20 transition-colors shrink-0"
              aria-label="Dismiss announcement"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 px-3.5 py-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Professional Phone Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-safe shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-5 h-16">
          {mobileTabItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className={`px-3 py-1 rounded-full transition-colors ${isActive ? 'bg-blue-50 dark:bg-blue-950/60' : ''}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="truncate">{item.name}</span>
                  </>
                )}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
            aria-label="Open full menu"
          >
            <div className="px-3 py-1 rounded-full">
              <Menu className="w-5 h-5" />
            </div>
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
