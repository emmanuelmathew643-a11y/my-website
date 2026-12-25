import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import {
  GraduationCap,
  Building,
  ShoppingCart,
  Wallet,
  Briefcase,
  Award,
  ArrowRight,
  MapPin,
  Sun,
  Moon,
  ShieldCheck,
  Users,
  Calendar,
  CheckCircle2,
  Sparkles,
  Megaphone,
  Wrench,
} from 'lucide-react';

const parseImages = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const resolveImg = (item) => {
  if (!item) return null;
  if (typeof item === 'string') return item;
  if (typeof item === 'object' && item.url) return item.url;
  return null;
};

export default function Landing() {
  const { theme, toggleTheme } = useTheme();
  const { siteName, announcement, showAnnouncement, maintenanceMode } = useSettings();
  const [counts, setCounts] = useState({ houses: 0, products: 0, opportunities: 0, events: 0 });
  const [sampleHouses, setSampleHouses] = useState([]);
  const [sampleProducts, setSampleProducts] = useState([]);
  const [sampleOpps, setSampleOpps] = useState([]);

  useEffect(() => {
    let active = true;
    const loadPublicPreview = async () => {
      const [hRes, pRes, oRes, eRes] = await Promise.allSettled([
        api.get('/housing'),
        api.get('/marketplace'),
        api.get('/opportunities'),
        api.get('/events'),
      ]);

      if (!active) return;

      const houses = hRes.status === 'fulfilled' && Array.isArray(hRes.value.data?.data) ? hRes.value.data.data : [];
      const products = pRes.status === 'fulfilled' && Array.isArray(pRes.value.data?.data) ? pRes.value.data.data : [];
      const opps = oRes.status === 'fulfilled' && Array.isArray(oRes.value.data?.data) ? oRes.value.data.data : [];
      const events = eRes.status === 'fulfilled' && Array.isArray(eRes.value.data?.data?.events) ? eRes.value.data.data.events : [];

      setCounts({
        houses: houses.length,
        products: products.length,
        opportunities: opps.length,
        events: events.length,
      });
      setSampleHouses(houses.slice(0, 2));
      setSampleProducts(products.slice(0, 2));
      setSampleOpps(opps.slice(0, 2));
    };

    loadPublicPreview();
    return () => { active = false; };
  }, []);

  const features = [
    {
      title: 'Student Housing',
      desc: 'Browse verified rooms and apartments near ULK, UR, AUCA, Kepler, and ALU, or match with compatible roommates.',
      icon: Building,
      color: 'text-blue-600',
      bg: 'bg-blue-50 dark:bg-blue-900/30',
      stat: counts.houses > 0 ? `${counts.houses} active listing${counts.houses === 1 ? '' : 's'}` : 'Rooms & roommates',
    },
    {
      title: 'Marketplace',
      desc: 'Buy and sell textbooks, laptops, furniture, and essentials with fellow students, plus a guide to local markets in Rwanda.',
      icon: ShoppingCart,
      color: 'text-orange-600',
      bg: 'bg-orange-50 dark:bg-orange-900/30',
      stat: counts.products > 0 ? `${counts.products} item${counts.products === 1 ? '' : 's'} for sale` : 'Books, tech & markets',
    },
    {
      title: 'Budget & MoMo',
      desc: 'Track cash and MTN Mobile Money spending, set a monthly budget target in RWF, and log daily transport or meals in seconds.',
      icon: Wallet,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50 dark:bg-emerald-900/30',
      stat: 'RWF expense tracker',
    },
    {
      title: 'Essential Services',
      desc: 'Step-by-step guides for student visas and immigration, bank accounts, SIM & MoMo codes, healthcare, transport fares, and Kinyarwanda.',
      icon: Briefcase,
      color: 'text-sky-600',
      bg: 'bg-sky-50 dark:bg-sky-900/30',
      stat: '6 campus survival guides',
    },
    {
      title: 'Jobs & Opportunities',
      desc: 'Discover internships, student part-time jobs, scholarships, and campus events across Kigali, Huye, and beyond.',
      icon: Award,
      color: 'text-amber-600',
      bg: 'bg-amber-50 dark:bg-amber-900/30',
      stat: counts.opportunities > 0 ? `${counts.opportunities} open role${counts.opportunities === 1 ? '' : 's'}` : 'Internships & scholarships',
    },
  ];

  const hasLivePreview = sampleHouses.length > 0 || sampleProducts.length > 0 || sampleOpps.length > 0;

  return (
    <div className="min-h-screen bg-[#f0f4f8] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-600/25 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white block leading-none truncate">
                {siteName || 'Student Hub Rwanda'}
              </span>
              <span className="hidden xs:inline sm:inline text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                Live • Learn • Grow
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/login"
              className="px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-600/25 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <span className="sm:hidden">Join Free</span>
              <span className="hidden sm:inline">Create Account</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Global Maintenance / Announcement Banners from Admin Settings */}
      {maintenanceMode && (
        <div className="flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 text-white text-xs sm:text-sm font-semibold">
          <Wrench className="w-4 h-4 shrink-0" />
          <span>Student Hub Rwanda is currently under scheduled maintenance. New registrations may be paused.</span>
        </div>
      )}
      {showAnnouncement && announcement && (
        <div className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-xs sm:text-sm font-medium">
          <Megaphone className="w-4 h-4 shrink-0" />
          <span>{announcement}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-5 pb-6 sm:pt-14 sm:pb-12">
          <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0f1d3a] via-[#1a2d5a] to-[#0a1628] text-white p-5 sm:p-10 lg:p-12 shadow-xl">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-500/25 via-transparent to-transparent pointer-events-none" />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold">
                  <span>🇷🇼 Built for university students in Rwanda</span>
                </span>
                <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
                  Settle into campus life in Rwanda — all in one place.
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  Find student rooms, buy and sell affordable essentials, manage your monthly RWF budget, use step-by-step settlement guides, and apply for student jobs and internships.
                </p>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
                  <Link
                    to="/register"
                    className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2"
                  >
                    <span>Create Free Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition text-center"
                  >
                    Sign In
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Free student account
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
                    Reviewed listings &amp; ID verification
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-purple-300" />
                    Campus communities &amp; events
                  </span>
                </div>
              </div>

              {/* Right summary panel */}
              <div className="lg:col-span-5 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-200">What&apos;s inside</span>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-slate-300">Housing</div>
                    <div className="text-lg font-extrabold mt-0.5">{counts.houses > 0 ? `${counts.houses} Rooms` : 'Rooms & Flats'}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-slate-300">Marketplace</div>
                    <div className="text-lg font-extrabold mt-0.5">{counts.products > 0 ? `${counts.products} Items` : 'Buy & Sell'}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-slate-300">Opportunities</div>
                    <div className="text-lg font-extrabold mt-0.5">{counts.opportunities > 0 ? `${counts.opportunities} Open` : 'Jobs & Grants'}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                    <div className="text-slate-300">Campus Events</div>
                    <div className="text-lg font-extrabold mt-0.5">{counts.events > 0 ? `${counts.events} Upcoming` : 'Meetups'}</div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Works across ULK, University of Rwanda (Kigali &amp; Huye), AUCA, Kepler, ALU, INES, and Mount Kenya University.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Five core features: Housing, Marketplace, Budget, Services, Jobs */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <div className="mb-6">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              Everything you need for student life
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Create your account to browse full details, save favorites, and join your campus network.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className={`w-11 h-11 rounded-xl ${f.bg} ${f.color} flex items-center justify-center mb-4`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">{f.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                      {f.desc}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    {f.stat}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Live public snapshot when real listings exist */}
        {hasLivePreview && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  Live on Student Hub right now
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real listings posted by verified members and campus partners
                </p>
              </div>
              <Link to="/register" className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1">
                Join to view all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sampleHouses.map((h) => {
                const img = resolveImg(parseImages(h.images)[0]);
                return (
                  <Link
                    key={`h-${h.id}`}
                    to="/register"
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md transition"
                  >
                    <div className="h-36 bg-slate-800 relative flex items-center justify-center overflow-hidden">
                      {img ? (
                        <img src={img} alt={h.title} className="w-full h-full object-cover" />
                      ) : (
                        <Building className="w-10 h-10 text-slate-500" />
                      )}
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold uppercase">
                        Housing
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{h.title}</h3>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" /> {h.location || 'Kigali'}
                      </p>
                      <p className="text-xs font-extrabold text-blue-600 dark:text-blue-400 mt-2">
                        {Number(h.price || 0).toLocaleString()} RWF / month
                      </p>
                    </div>
                  </Link>
                );
              })}

              {sampleProducts.map((p) => {
                const img = resolveImg(parseImages(p.images)[0]);
                return (
                  <Link
                    key={`p-${p.id}`}
                    to="/register"
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md transition"
                  >
                    <div className="h-36 bg-slate-800 relative flex items-center justify-center overflow-hidden">
                      {img ? (
                        <img src={img} alt={p.title} className="w-full h-full object-cover" />
                      ) : (
                        <ShoppingCart className="w-10 h-10 text-slate-500" />
                      )}
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-purple-600 text-white text-[10px] font-bold uppercase">
                        {p.category || 'Marketplace'}
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{p.title}</h3>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" /> {p.location || 'Kigali'}
                      </p>
                      <p className="text-xs font-extrabold text-blue-600 dark:text-blue-400 mt-2">
                        {Number(p.price || 0).toLocaleString()} RWF
                      </p>
                    </div>
                  </Link>
                );
              })}

              {sampleOpps.map((o) => (
                <Link
                  key={`o-${o.id}`}
                  to="/register"
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between p-4"
                >
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 text-[10px] font-bold uppercase">
                      {o.type || 'Opportunity'}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-2 line-clamp-2">{o.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{o.company}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 shrink-0" /> {o.location || 'Kigali'}
                    </span>
                    {o.deadline && (
                      <span className="flex items-center gap-1 text-amber-600 font-semibold shrink-0">
                        <Calendar className="w-3 h-3" /> {new Date(o.deadline).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Bottom CTA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-12">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Ready to get started?</h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Create your free student account in under a minute or sign in if you already have one.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/login"
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/25 transition"
              >
                Create Account
              </Link>
            </div>
          </div>
        </section>
        {/* Footer */}
        <footer className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} {siteName || 'Student Hub Rwanda'}</span>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-blue-600 transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-blue-600 transition-colors">
              Terms of Service
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
