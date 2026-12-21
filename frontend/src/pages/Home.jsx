import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { useFavorites } from '../hooks/useFavorites';
import {
  Home as HomeIcon,
  ShoppingCart,
  Wallet,
  Users,
  Briefcase,
  Award,
  MapPin,
  Heart,
  Clock,
  Calendar,
  Building,
  Plus,
  Smartphone,
  ShieldCheck
} from 'lucide-react';

// Housing / product images are stored as a JSON string or an array (of URLs or { url } objects).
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

const resolveImageUrl = (item) => {
  if (!item) return null;
  if (typeof item === 'string') return item;
  if (typeof item === 'object' && item.url) return item.url;
  return null;
};

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function Home() {
  const { user } = useAuth();
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [featuredHouse, setFeaturedHouse] = useState(null);
  const [topProduct, setTopProduct] = useState(null);
  const [opportunity, setOpportunity] = useState(null);
  const [events, setEvents] = useState([]);
  const [budgetOverview, setBudgetOverview] = useState({ balance: 0, monthly_budget: 0, totalExpenses: 0 });
  const [announcements, setAnnouncements] = useState([]);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Food');
  const [expenseError, setExpenseError] = useState('');
  const [expenseSubmitting, setExpenseSubmitting] = useState(false);

  const loadDashboardData = async () => {
    try {
      const [housesRes, productsRes, oppsRes, budgetRes, settingsRes, eventsRes] = await Promise.allSettled([
        api.get('/housing'),
        api.get('/marketplace'),
        api.get('/opportunities'),
        api.get('/budget'),
        api.get('/settings/public'),
        api.get('/events')
      ]);

      if (housesRes.status === 'fulfilled' && housesRes.value.data.data?.[0]) {
        setFeaturedHouse(housesRes.value.data.data[0]);
      }
      if (productsRes.status === 'fulfilled' && productsRes.value.data.data?.[0]) {
        setTopProduct(productsRes.value.data.data[0]);
      }
      if (oppsRes.status === 'fulfilled' && oppsRes.value.data.data?.[0]) {
        setOpportunity(oppsRes.value.data.data[0]);
      }
      if (budgetRes.status === 'fulfilled' && budgetRes.value.data.data) {
        const bData = budgetRes.value.data.data;
        setBudgetOverview({
          balance: bData.budget?.balance || 0,
          monthly_budget: bData.budget?.monthly_budget || 0,
          totalExpenses: bData.totalExpenses || 0
        });
      }
      if (settingsRes.status === 'fulfilled' && settingsRes.value.data.data) {
        setAnnouncements(settingsRes.value.data.data.announcements || []);
      }
      if (eventsRes.status === 'fulfilled' && eventsRes.value.data.data) {
        setEvents(eventsRes.value.data.data.events || []);
      }
    } catch (err) {
      console.error('Error fetching dashboard summary', err);
    }
  };

  useEffect(() => {
    loadDashboardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuickExpense = async () => {
    const amount = Number(expenseAmount);
    if (!amount) return;
    setExpenseSubmitting(true);
    setExpenseError('');
    try {
      await api.post('/budget/expenses', {
        amount,
        category: expenseCategory,
        description: 'Quick expense from Home'
      });
      setExpenseAmount('');
      await loadDashboardData();
    } catch (err) {
      setExpenseError('Could not save expense. Please try again.');
    } finally {
      setExpenseSubmitting(false);
    }
  };

  // Six quick actions, including Campus Events
  const quickActions = [
    { title: 'Browse Houses', desc: 'Find your next home', icon: HomeIcon, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/30', border: 'border-blue-100 dark:border-blue-800', link: '/housing' },
    { title: 'Shop Marketplace', desc: 'Buy & sell products', icon: ShoppingCart, color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-900/30', border: 'border-orange-100 dark:border-orange-800', link: '/marketplace' },
    { title: 'Campus Events', desc: 'Hackathons & meetups', icon: Calendar, color: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-900/30', border: 'border-indigo-100 dark:border-indigo-800', link: '/events' },
    { title: 'Join Community', desc: 'Meet & connect', icon: Users, color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/30', border: 'border-purple-100 dark:border-purple-800', link: '/community' },
    { title: 'Explore Services', desc: 'Get essential help', icon: Briefcase, color: 'text-sky-500', bg: 'bg-sky-50 dark:bg-sky-900/30', border: 'border-sky-100 dark:border-sky-800', link: '/services' },
    { title: 'Find Opportunities', desc: 'Internships & jobs', icon: Award, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/30', border: 'border-amber-100 dark:border-amber-800', link: '/opportunities' },
  ];

  // Profile completion from real user data; missing fields become next-step links.
  const profileChecks = [
    { key: 'avatar', label: 'Add your photo' },
    { key: 'phone', label: 'Add your phone' },
    { key: 'university', label: 'Add your university' },
    { key: 'program', label: 'Add your program' },
    { key: 'year', label: 'Add your year' },
    { key: 'city', label: 'Add your city' },
  ];
  const missingProfileFields = profileChecks.filter((field) => !user || !user[field.key]);
  const profileCompletion = Math.round(((profileChecks.length - missingProfileFields.length) / profileChecks.length) * 100);

  // Upcoming rail: real campus events + the nearest opportunity deadline + latest announcement
  const upcomingItems = [];
  events.slice(0, 2).forEach((event) => {
    upcomingItems.push({
      title: 'Campus Event',
      subtitle: [event.title, event.date ? formatDate(event.date) : null].filter(Boolean).join(' • '),
      icon: Calendar,
      color: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600',
      link: `/events/${event.id}`
    });
  });
  if (opportunity) {
    upcomingItems.push({
      title: 'Opportunity Deadline',
      subtitle: [opportunity.title, opportunity.deadline ? formatDate(opportunity.deadline) : null].filter(Boolean).join(' • '),
      icon: Clock,
      color: 'bg-amber-100 dark:bg-amber-900/40 text-amber-600',
      link: `/opportunities/${opportunity.id}`
    });
  }
  if (announcements[0]) {
    upcomingItems.push({
      title: 'Announcement',
      subtitle: [announcements[0].title, announcements[0].published_at ? formatDate(announcements[0].published_at) : null].filter(Boolean).join(' • '),
      icon: ShieldCheck,
      color: 'bg-blue-100 dark:bg-blue-900/40 text-blue-600',
      link: `/announcements?id=${encodeURIComponent(announcements[0].id)}`
    });
  }

  const houseImage = featuredHouse ? resolveImageUrl(parseImages(featuredHouse.images)[0]) : null;
  const productImage = topProduct ? resolveImageUrl(parseImages(topProduct.images)[0]) : null;
  const houseAmenities = featuredHouse ? parseImages(featuredHouse.amenities) : [];
  const budgetHasData = budgetOverview.monthly_budget > 0 || budgetOverview.totalExpenses > 0;
  const budgetRatio = budgetOverview.monthly_budget > 0
    ? Math.min(100, Math.round((budgetOverview.totalExpenses / budgetOverview.monthly_budget) * 100))
    : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
      {/* Left 3 Columns */}
      <div className="xl:col-span-3 space-y-6">

        {/* 1. Greeting banner */}
        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm bg-gradient-to-r from-[#0d2348] via-[#1a386d] to-[#254d8c] text-white p-5 sm:p-8 min-h-[170px] sm:min-h-[190px] flex flex-col justify-between">
          <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(circle_at_bottom_left,_var(--tw-gradient-stops))] from-sky-400 via-transparent to-transparent" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
                Hello, {user?.name ? user.name.split(' ')[0] : 'Student'} <span className="animate-pulse">👋</span>
              </h1>
              <h2 className="text-base sm:text-lg font-semibold text-blue-200 mt-1">
                Welcome back to Student Hub Rwanda!
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Find accommodation, manage your finances, connect with other students, discover opportunities and more.
              </p>
            </div>

            {/* User profile mini card */}
            <div className="shrink-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 text-white shadow-xl w-full sm:w-72">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center font-bold text-lg text-white ring-4 ring-white/20 overflow-hidden shadow-md">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user?.name} className="w-full h-full object-cover" />
                  ) : (
                    <span>{user?.name ? user.name.slice(0, 2).toUpperCase() : 'ST'}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm tracking-tight truncate">{user?.name || 'Student'}</h3>
                  <p className="text-xs text-blue-200 truncate">
                    {user?.program || 'Add your program'}{user?.year ? ` • ${user.year}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {user?.university || 'Add your university'}
                  </p>
                </div>
              </div>

              {/* Verification badge only after verification */}
              {user?.verification?.type && (
                <span className="inline-flex items-center gap-1 mt-3 text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-400/30">
                  <ShieldCheck className="w-3 h-3" /> Verified {user.verification.type}
                </span>
              )}

              {/* Profile completion with next-step links */}
              <div className="mt-4 pt-3 border-t border-white/15">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold text-blue-100">Profile completion</span>
                  <span className="text-[11px] font-bold text-white">{profileCompletion}%</span>
                </div>
                <div className="w-full bg-white/20 rounded-full h-1.5 overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${profileCompletion}%` }} />
                </div>
                {missingProfileFields.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {missingProfileFields.slice(0, 3).map((field) => (
                      <Link
                        key={field.key}
                        to="/settings"
                        className="text-[10px] font-semibold text-blue-100 bg-white/10 hover:bg-white/20 px-2 py-0.5 rounded-full transition-colors"
                      >
                        {field.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Quick actions */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.title}
                to={action.link}
                className={`bg-white dark:bg-slate-800 p-4 rounded-2xl border ${action.border} shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between group`}
              >
                <div className={`w-10 h-10 rounded-xl ${action.bg} ${action.color} flex items-center justify-center mb-3 transition-transform group-hover:scale-110`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug">
                    {action.title}
                  </h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                    {action.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* 3. Four live cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

          {/* Housing */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/80 p-4 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600">
                    <HomeIcon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">Featured Housing</span>
                </div>
                <Link to="/housing" className="text-[11px] font-semibold text-blue-600 hover:underline">View all</Link>
              </div>

              {featuredHouse ? (
                <>
                  <div className="relative rounded-xl overflow-hidden aspect-[4/3] bg-gradient-to-tr from-slate-800 to-slate-700 mb-3 group">
                    {houseImage ? (
                      <img src={houseImage} alt={featuredHouse.title} className="absolute inset-0 w-full h-full object-cover" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                        <Building className="w-12 h-12 stroke-[1.2]" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2 px-2 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-md uppercase">
                      For Rent
                    </div>
                    <button
                      onClick={(e) => toggleFavorite(e, featuredHouse.id, 'housing')}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm text-slate-700 dark:text-slate-200 hover:text-red-500 transition-colors"
                      title="Save to favorites"
                    >
                      <Heart className={`w-3.5 h-3.5 transition-colors ${favoriteIds.has(featuredHouse.id) ? 'fill-red-500 text-red-500' : ''}`} />
                    </button>
                  </div>

                  <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">{featuredHouse.title}</h4>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <span className="truncate">{featuredHouse.location}</span>
                  </div>
                  <div className="mt-2 text-xs font-extrabold text-blue-600 dark:text-blue-400">
                    {Number(featuredHouse.price || 0).toLocaleString()} RWF <span className="font-normal text-[10px] text-slate-400">/ month</span>
                  </div>
                  {(featuredHouse.rooms || featuredHouse.bathrooms || houseAmenities.length > 0) && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                      {featuredHouse.rooms ? <span>{featuredHouse.rooms} {featuredHouse.rooms === 1 ? 'Room' : 'Rooms'}</span> : null}
                      {featuredHouse.bathrooms ? <span>• {featuredHouse.bathrooms} {featuredHouse.bathrooms === 1 ? 'Bathroom' : 'Bathrooms'}</span> : null}
                      {houseAmenities.slice(0, 2).map((a) => <span key={a}>• {a}</span>)}
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl aspect-[4/3] bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center p-3">
                  <Building className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">No rooms listed yet.</p>
                  <Link to="/housing/add" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline">
                    <Plus className="w-3 h-3" /> List a room
                  </Link>
                </div>
              )}
            </div>

            {featuredHouse && (
              <Link
                to={`/housing/${featuredHouse.id}`}
                className="mt-3 w-full py-2 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold text-center transition-colors"
              >
                View Details →
              </Link>
            )}
          </div>

          {/* Marketplace */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/80 p-4 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-600">
                    <ShoppingCart className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">Marketplace</span>
                </div>
                <Link to="/marketplace" className="text-[11px] font-semibold text-blue-600 hover:underline">View all</Link>
              </div>

              {topProduct ? (
                <>
                  <div className="relative rounded-xl overflow-hidden aspect-[4/3] bg-gradient-to-tr from-slate-800 to-slate-700 mb-3 group">
                    {productImage ? (
                      <img src={productImage} alt={topProduct.title} className="absolute inset-0 w-full h-full object-cover" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                        <ShoppingCart className="w-12 h-12 stroke-[1.2]" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2 px-2 py-0.5 bg-purple-600 text-white text-[10px] font-bold rounded-md">
                      {topProduct.category || 'General'}
                    </div>
                    <button
                      onClick={(e) => toggleFavorite(e, topProduct.id, 'marketplace')}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm text-slate-700 dark:text-slate-200 hover:text-red-500 transition-colors"
                      title="Save to favorites"
                    >
                      <Heart className={`w-3.5 h-3.5 transition-colors ${favoriteIds.has(topProduct.id) ? 'fill-red-500 text-red-500' : ''}`} />
                    </button>
                  </div>

                  <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">{topProduct.title}</h4>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <span className="truncate">{topProduct.location}</span>
                  </div>
                  <div className="mt-2 text-xs font-extrabold text-blue-600 dark:text-blue-400">
                    {Number(topProduct.price || 0).toLocaleString()} RWF
                  </div>
                  {topProduct.condition && (
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                      <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-[9px]">{topProduct.condition}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl aspect-[4/3] bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center p-3">
                  <ShoppingCart className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">No items listed yet.</p>
                  <Link to="/marketplace/add" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline">
                    <Plus className="w-3 h-3" /> Sell an item
                  </Link>
                </div>
              )}
            </div>

            {topProduct && (
              <Link
                to={`/marketplace/${topProduct.id}`}
                className="mt-3 w-full py-2 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold text-center transition-colors"
              >
                View Details →
              </Link>
            )}
          </div>

          {/* Budget */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/80 p-4 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">Budget Overview</span>
                </div>
                <Link to="/budgeting" className="text-[11px] font-semibold text-blue-600 hover:underline">View all</Link>
              </div>

              {budgetHasData ? (
                <>
                  <div className="my-3 flex items-center justify-center">
                    <div className="relative w-28 h-28 flex items-center justify-center">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                        <path className="text-slate-100 dark:text-slate-700" strokeWidth="3.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path className="text-blue-600" strokeDasharray={`${budgetRatio}, 100`} strokeWidth="3.5" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                      </svg>
                      <div className="absolute flex flex-col items-center">
                        <span className="text-sm font-extrabold text-slate-800 dark:text-white">{budgetRatio}%</span>
                        <span className="text-[8px] text-slate-400">of monthly budget</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                      <span>Total Balance</span>
                      <span className="font-bold text-slate-900 dark:text-white">{budgetOverview.balance.toLocaleString()} RWF</span>
                    </div>
                    <div className="flex justify-between items-center text-red-500">
                      <span className="text-[11px]">Total Expenses</span>
                      <span className="font-bold">{budgetOverview.totalExpenses.toLocaleString()} RWF</span>
                    </div>
                    <div className="flex justify-between items-center text-slate-400 text-[11px] pt-1 border-t border-slate-100 dark:border-slate-700">
                      <span>Monthly Budget</span>
                      <span>{budgetOverview.monthly_budget.toLocaleString()} RWF</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-xl aspect-[4/3] bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center p-3">
                  <Wallet className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">No expenses yet — add today&apos;s transport.</p>
                  <Link to="/budgeting" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline">
                    <Plus className="w-3 h-3" /> Add expense
                  </Link>
                </div>
              )}
            </div>

            <Link
              to="/budgeting"
              className="mt-3 w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold text-center transition-colors shadow-sm shadow-blue-500/20"
            >
              View Insights →
            </Link>
          </div>

          {/* Next opportunity */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/80 p-4 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600">
                    <Award className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">Next Opportunity</span>
                </div>
                <Link to="/opportunities" className="text-[11px] font-semibold text-blue-600 hover:underline">View all</Link>
              </div>

              {opportunity ? (
                <>
                  <div className="relative rounded-xl overflow-hidden aspect-[4/3] bg-gradient-to-tr from-slate-800 to-slate-700 mb-3">
                    <div className="absolute top-2 left-2 px-2 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-md">
                      {opportunity.type || 'Opportunity'}
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                      <Award className="w-12 h-12 stroke-[1.2]" />
                    </div>
                  </div>

                  <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">{opportunity.title}</h4>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5 truncate">{opportunity.company}</div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-1">
                    <MapPin className="w-3 h-3" />
                    <span className="truncate">{opportunity.location}{opportunity.remote_possible ? ' (Remote possible)' : ''}</span>
                  </div>
                  {opportunity.deadline && (
                    <div className="flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                      <Clock className="w-3 h-3" />
                      <span>Deadline: {formatDate(opportunity.deadline)}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl aspect-[4/3] bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center p-3">
                  <Award className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">No open opportunities yet.</p>
                  <Link to="/opportunities" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline">
                    Browse opportunities
                  </Link>
                </div>
              )}
            </div>

            {opportunity && (
              <Link
                to={`/opportunities/${opportunity.id}`}
                className="mt-3 w-full py-2 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold text-center transition-colors"
              >
                View Details →
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Right column */}
      <div className="space-y-6">

        {/* Upcoming / Recent */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Upcoming / Recent</span>
            </h3>
            <Link to="/events" className="text-[11px] font-semibold text-blue-600 hover:underline">
              View all →
            </Link>
          </div>

          <div className="space-y-3">
            {upcomingItems.length === 0 ? (
              <p className="text-xs text-slate-400">Nothing upcoming right now</p>
            ) : (
              upcomingItems.map((item, i) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={i}
                    to={item.link}
                    className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                  >
                    <div className={`p-2 rounded-lg ${item.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{item.title}</div>
                      <div className="text-[10px] text-slate-400 truncate">{item.subtitle}</div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Quick expense */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/80 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Smartphone className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">Quick expense</h3>
          </div>

          <div className="mb-3">
            <label className="text-[10px] text-slate-400 font-semibold">Amount (RWF)</label>
            <input
              type="number"
              min="0"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              placeholder="0"
              className="w-full mt-0.5 px-3 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {['Food', 'Transport', 'Rent', 'Shopping'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setExpenseCategory(c)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors ${expenseCategory === c ? 'bg-blue-600 text-white' : 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50'}`}
              >
                {c}
              </button>
            ))}
          </div>

          {expenseError && <p className="text-[10px] text-rose-500 mb-2">{expenseError}</p>}

          <button
            type="button"
            onClick={handleQuickExpense}
            disabled={!Number(expenseAmount) || expenseSubmitting}
            className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            {expenseSubmitting ? 'Saving…' : 'Add expense'}
          </button>
        </div>
      </div>
    </div>
  );
}
