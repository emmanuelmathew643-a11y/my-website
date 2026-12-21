import React, { useState, useEffect, useRef, useMemo } from 'react';
import { NavLink, useNavigate, Outlet, Link, useLocation } from 'react-router-dom';
import { useAdmin } from '../../context/AdminAuthContext';
import { useTheme } from '../../context/ThemeContext';
import adminApi from '../../utils/adminApi';
import { ToastProvider, ConfirmProvider } from './components/AdminUI';
import {
  LayoutDashboard, Users, Home, ShoppingBag, Wallet, UsersRound,
  Building2, Briefcase, Calendar, Flag, Crown, Megaphone,
  BarChart3, Settings, ShieldCheck, ScrollText, LogOut, Menu, X, GraduationCap,
  Bell, ExternalLink, PanelLeftClose, PanelLeftOpen, ChevronDown,
  Sun, Moon, UserCog, ShieldAlert, BadgeCheck
} from 'lucide-react';

const menuItems = [
  { to: '/admin', label: 'Dashboard Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/verifications', label: 'Verifications', icon: BadgeCheck },
  { to: '/admin/housing', label: 'Housing Management', icon: Home },
  { to: '/admin/marketplace', label: 'Marketplace Management', icon: ShoppingBag },
  { to: '/admin/budgeting', label: 'Budgeting Management', icon: Wallet },
  { to: '/admin/communities', label: 'Community Management', icon: UsersRound },
  { to: '/admin/services', label: 'Services Management', icon: Building2 },
  { to: '/admin/opportunities', label: 'Opportunities Management', icon: Briefcase },
  { to: '/admin/events', label: 'Events Management', icon: Calendar },
  { to: '/admin/reports', label: 'Reports & Moderation', icon: Flag },
  { to: '/admin/premium', label: 'Subscriptions & Payments', icon: Crown },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/admin/security', label: 'Roles & Permissions', icon: ShieldCheck },
  { to: '/admin/settings', label: 'Platform Settings', icon: Settings },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
];

function useOutsideClick(ref, onOutside) {
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, [ref, onOutside]);
}

export default function AdminLayout({ children }) {
  const { adminUser, adminLogout } = useAdmin();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('adminSidebarCollapsed') === '1');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const userMenuRef = useRef(null);
  useOutsideClick(userMenuRef, () => setUserMenuOpen(false));

  useEffect(() => {
    localStorage.setItem('adminSidebarCollapsed', collapsed ? '1' : '0');
  }, [collapsed]);

  // Close the mobile drawer whenever the route changes
  useEffect(() => {
    setSidebarOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  // Lock body scroll while the mobile drawer is open
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [sidebarOpen]);

  // Live unread notification count
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await adminApi.get('/notifications');
        if (active && res.data?.success) setUnread(res.data.data.unread || 0);
      } catch {
        /* non-critical */
      }
    })();
    return () => { active = false; };
  }, [location.pathname]);

  const currentTitle = useMemo(() => {
    const match = menuItems.find((m) => (m.end ? location.pathname === m.to : location.pathname.startsWith(m.to)));
    return match?.label || 'Administration';
  }, [location.pathname]);

  const handleLogout = () => {
    adminLogout();
    navigate('/admin/login', { replace: true });
  };

  const navClass = ({ isActive }) =>
    `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
      isActive
        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
    }`;

  return (
    <ToastProvider>
      <ConfirmProvider>
        <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex">
          {/* Sidebar */}
          <aside
            className={`fixed lg:sticky lg:top-0 lg:h-screen inset-y-0 left-0 z-40 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transform transition-all duration-200 ${
              collapsed ? 'w-72 lg:w-[76px]' : 'w-72'
            } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
          >
            {/* Logo */}
            <div className={`flex items-center gap-3 px-4 py-5 border-b border-slate-200 dark:border-slate-800 ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}>
              <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-600/30">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
                <h1 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight truncate">Student Hub</h1>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Rwanda Admin</p>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden ml-auto p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Menu */}
            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={navClass}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                    {item.to === '/admin/notifications' && unread > 0 && (
                      <span className={`ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ${collapsed ? 'lg:hidden' : ''}`}>
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            {/* Collapse toggle (desktop) */}
            <div className="hidden lg:block px-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setCollapsed((c) => !c)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${collapsed ? 'justify-center' : ''}`}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                <span className={collapsed ? 'lg:hidden' : ''}>Collapse</span>
              </button>
            </div>

            {/* Logout */}
            <div className="p-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={handleLogout}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ${collapsed ? 'justify-center' : ''}`}
                title="Log out"
              >
                <LogOut className="w-4 h-4" />
                <span className={collapsed ? 'lg:hidden' : ''}>Logout</span>
              </button>
            </div>
          </aside>

          {/* Mobile overlay */}
          {sidebarOpen && (
            <div
              className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-sm lg:hidden animate-admin-fade-in"
              onClick={() => setSidebarOpen(false)}
            />
          )}

          {/* Main content */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Top bar */}
            <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Open navigation"
                >
                  <Menu className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                </button>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 hidden sm:block">Administration</p>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">{currentTitle}</h2>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition"
                  title="Open public Student Hub site"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                  <span>Student Portal</span>
                </Link>

                <button
                  onClick={toggleTheme}
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  aria-label="Toggle dark mode"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <Link
                  to="/admin/notifications"
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 relative transition"
                  title="Admin notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </Link>

                <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 hidden sm:block" />

                {/* User menu */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setUserMenuOpen((o) => !o)}
                    className="flex items-center gap-2 p-1 pr-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                  >
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                      {(adminUser?.name || 'A').charAt(0).toUpperCase()}
                    </div>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform hidden sm:block ${userMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden animate-admin-scale-in">
                      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{adminUser?.name || 'Admin'}</p>
                        <p className="text-[11px] text-slate-500 truncate">{adminUser?.email || 'admin@studenthub.rw'}</p>
                        <span className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 text-[10px] font-bold uppercase tracking-wide">
                          <ShieldAlert className="w-3 h-3" />
                          {String(adminUser?.role || 'super_admin').replace('_', ' ')}
                        </span>
                      </div>
                      <div className="p-1.5">
                        <Link
                          to="/admin/security"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          <UserCog className="w-4 h-4" />
                          Roles & Permissions
                        </Link>
                        <Link
                          to="/admin/settings"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          <Settings className="w-4 h-4" />
                          Platform Settings
                        </Link>
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* Page content */}
            <main className="flex-1 p-3.5 sm:p-6 lg:p-8 overflow-x-hidden pb-safe">
              <Outlet />
              {children}
            </main>
          </div>
        </div>
      </ConfirmProvider>
    </ToastProvider>
  );
}
