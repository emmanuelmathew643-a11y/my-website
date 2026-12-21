import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { usePremium } from '../../hooks/usePremium';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import ReportModal from '../../components/ReportModal';
import {
  Globe,
  Building,
  Smartphone,
  HeartPulse,
  BookOpen,
  Bus,
  ArrowRight,
  PhoneCall,
  ShieldAlert,
  Crown,
  Lock,
  Plus,
  Trash2,
  Phone,
  Mail,
  Star,
  MapPin,
  Tag,
  Sparkles,
  X,
  Check,
  Search,
  Filter,
  Loader2,
  Briefcase,
  Flag
} from 'lucide-react';

export default function ServicesHome() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { isPremium, requirePremium, PremiumModal } = usePremium();
  const [reportTarget, setReportTarget] = useState(null);

  // Student services state
  const [studentServices, setStudentServices] = useState([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Add Service Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [submittingService, setSubmittingService] = useState(false);
  const [newServiceForm, setNewServiceForm] = useState({
    title: '',
    category: 'Tutoring',
    price: '',
    price_unit: 'per hour',
    location: 'Kigali',
    contact_phone: user?.phone || '+250 788 ',
    contact_email: user?.email || '',
    description: ''
  });

  // Contact Provider Modal
  const [contactModalService, setContactModalService] = useState(null);
  const [contactMessage, setContactMessage] = useState('Hello! I saw your student service listing on Student Hub Rwanda and would like to book or ask a question.');
  const [contactSent, setContactSent] = useState(false);
  const [sendingContact, setSendingContact] = useState(false);

  const serviceCategories = [
    'All',
    'Tutoring',
    'Moving & Transport',
    'Tech Support',
    'Academic Writing',
    'Laundry & Cleaning',
    'Photography',
    'Other'
  ];

  const fetchStudentServices = async () => {
    setLoadingServices(true);
    try {
      const params = {};
      if (serviceSearch) params.search = serviceSearch;
      if (selectedCategory && selectedCategory !== 'All') params.category = selectedCategory;

      const res = await api.get('/services', { params });
      if (res.data.success) {
        setStudentServices(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch services', err);
    } finally {
      setLoadingServices(false);
    }
  };

  useEffect(() => {
    fetchStudentServices();
  }, [selectedCategory]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchStudentServices();
  };

  const handleOpenAddService = () => {
    requirePremium(() => {
      setAddModalOpen(true);
    });
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    setSubmittingService(true);
    try {
      const res = await api.post('/services', {
        ...newServiceForm,
        price: Number(newServiceForm.price)
      });
      if (res.data.success) {
        setAddModalOpen(false);
        setNewServiceForm({
          title: '',
          category: 'Tutoring',
          price: '',
          price_unit: 'per hour',
          location: 'Kigali',
          contact_phone: user?.phone || '+250 788 ',
          contact_email: user?.email || '',
          description: ''
        });
        if (res.data.data?.status === 'pending') {
          toast.success('Service submitted! It will appear to other students once an admin approves it.');
        }
        fetchStudentServices();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to post service listing');
    } finally {
      setSubmittingService(false);
    }
  };

  const handleDeleteService = (id) => {
    requirePremium(async () => {
      if (!(await confirm({ title: 'Delete service', message: 'Delete this service listing?', tone: 'danger' }))) return;
      try {
        await api.delete(`/services/${id}`);
        setStudentServices((prev) => prev.filter((s) => s.id !== id));
        toast.success('Service listing deleted.');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to remove service');
      }
    });
  };

  const handleSendContact = async (e) => {
    e.preventDefault();
    setSendingContact(true);
    try {
      await api.post(`/services/${contactModalService.id}/contact`, { message: contactMessage });
      setContactSent(true);
      setTimeout(() => {
        setContactModalService(null);
        setContactSent(false);
      }, 1800);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to contact provider');
    } finally {
      setSendingContact(false);
    }
  };

  const guideServices = [
    {
      title: 'Immigration & Permits',
      subtitle: 'Student visas, permits by nationality, DGIE contacts, and renewal guides.',
      icon: Globe,
      color: 'text-blue-600',
      bg: 'bg-blue-50 dark:bg-blue-900/30',
      link: '/services/immigration',
      badge: 'Visas & Residency',
      premium: false
    },
    {
      title: 'Banking & Finance',
      subtitle: 'How to open student bank accounts, Dahabshiil transfers, BPR, BK, and ATMs.',
      icon: Building,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50 dark:bg-emerald-900/30',
      link: '/services/banking',
      badge: 'BK • Equity • Dahabshiil',
      premium: true
    },
    {
      title: 'SIM Card & Mobile Money',
      subtitle: 'MTN MoMo (*182#) codes, internet data bundles, call minutes, and Airtel.',
      icon: Smartphone,
      color: 'text-amber-500',
      bg: 'bg-amber-50 dark:bg-amber-900/30',
      link: '/services/simcard',
      badge: 'MoMo • USSD Codes',
      premium: false
    },
    {
      title: 'Healthcare & Insurance',
      subtitle: 'Hospitals (CHUK, King Faisal), Mutuelle de Santé enrollment, pharmacies.',
      icon: HeartPulse,
      color: 'text-rose-500',
      bg: 'bg-rose-50 dark:bg-rose-900/30',
      link: '/services/healthcare',
      badge: 'Medical & Emergency',
      premium: true
    },
    {
      title: 'Kinyarwanda Language Hub',
      subtitle: 'Essential phrases with pronunciation for markets, transport, campus, and emergency.',
      icon: BookOpen,
      color: 'text-purple-600',
      bg: 'bg-purple-50 dark:bg-purple-900/30',
      link: '/services/language',
      badge: 'Learn Kinyarwanda',
      premium: false
    },
    {
      title: 'Transport & Travel',
      subtitle: 'Check real road distances and RURA fares for Tap&Go buses, moto-taxis, Yego Cab, Yango, Move VW & intercity coaches.',
      icon: Bus,
      color: 'text-teal-600',
      bg: 'bg-teal-50 dark:bg-teal-900/30',
      link: '/services/transport',
      badge: 'Fares & Routes',
      premium: true
    },
  ];

  const handleGuideClick = (s) => {
    if (s.premium && !isPremium) {
      requirePremium(() => navigate(s.link));
    } else {
      navigate(s.link);
    }
  };

  return (
    <div className="space-y-10 max-w-6xl mx-auto pb-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0d2348] via-[#16356b] to-[#1d4ed8] text-white p-8 sm:p-10 shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <span className="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold uppercase tracking-wider text-blue-200">
            🇷🇼 Welcome to Rwanda
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold mt-3 tracking-tight">
            Essential Student Services Guide
          </h1>
          <p className="text-sm sm:text-base text-blue-100 mt-2 leading-relaxed">
            Everything an incoming or continuing student needs to settle smoothly into university life, find verified services, and connect with peer professionals.
          </p>
        </div>
      </div>

      {/* Section 1: 6 Core Guides */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Living & Campus Guides</h2>
            <p className="text-xs text-slate-500">Official guidelines, emergency steps, and campus survival in Rwanda</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {guideServices.map((s, idx) => {
            const Icon = s.icon;
            return (
              <button
                key={idx}
                onClick={() => handleGuideClick(s)}
                className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group text-left relative"
              >
                {s.premium && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 bg-gradient-to-r from-amber-400 to-yellow-500 text-white text-[10px] font-bold rounded-full shadow-sm">
                    <Crown className="w-2.5 h-2.5" />
                    PREMIUM
                  </span>
                )}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-2xl ${s.bg} ${s.color} flex items-center justify-center transition-transform group-hover:scale-110 shadow-sm`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full">
                      {s.badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                    {s.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                    {s.subtitle}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                  <span className="flex items-center gap-1.5">
                    {s.premium && !isPremium ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-500" />
                        <span className="text-amber-600">Premium Consultation</span>
                      </>
                    ) : (
                      'Explore Full Guide'
                    )}
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Student Services & Freelancers Directory (User can Add & Remove with Premium) */}
      <div className="space-y-6 pt-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-8">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Student & Campus Services 💼</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 flex items-center gap-1">
                <Crown className="w-3 h-3 text-amber-500" />
                Premium Posting
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Peer tutoring, campus luggage moving, laptop repair, translations, and verified freelance services.
            </p>
          </div>

          <button
            onClick={handleOpenAddService}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/30 transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Post a Service Listing</span>
            <Crown className="w-3.5 h-3.5 text-amber-300" />
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {serviceCategories.map((c) => (
            <button
              key={c}
              onClick={() => setSelectedCategory(c)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCategory === c
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex gap-3 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={serviceSearch}
              onChange={(e) => setServiceSearch(e.target.value)}
              placeholder="Search peer tutors, moving, repair..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 dark:bg-slate-700 hover:bg-black text-white text-xs font-semibold rounded-xl transition"
          >
            Search
          </button>
        </form>

        {/* Services Grid */}
        {loadingServices ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white dark:bg-slate-800 rounded-3xl h-48 animate-pulse border border-slate-100 dark:border-slate-700" />
            ))}
          </div>
        ) : studentServices.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-slate-100 dark:border-slate-700 max-w-md mx-auto">
            <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <h4 className="text-base font-bold text-slate-800 dark:text-white">No services found</h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">Be the first to list a student service in this category!</p>
            <button
              onClick={handleOpenAddService}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post a Service</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {studentServices.map((service) => (
              <div
                key={service.id}
                className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-[10px] font-bold uppercase tracking-wide">
                        {service.category}
                      </span>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white mt-1 group-hover:text-blue-600 transition-colors">
                        {service.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                        <span>By {service.provider_name}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{service.location}</span>
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                        {Number(service.price).toLocaleString()} RWF
                      </div>
                      <span className="text-[10px] text-slate-400">{service.price_unit}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 leading-relaxed line-clamp-3">
                    {service.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs text-amber-500 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{service.rating || '5.0'}</span>
                    <span className="text-[10px] text-slate-400 font-normal">Verified Provider</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {user?.id !== service.user_id && (
                      <button
                        onClick={() => setReportTarget(service)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition"
                        title="Report service"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                    {user?.id === service.user_id && (
                      <button
                        onClick={() => handleDeleteService(service.id)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition"
                        title="Delete listing (Premium)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      onClick={() => setContactModalService(service)}
                      className="px-4 py-2 bg-slate-900 dark:bg-slate-700 hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Contact Provider</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 3: Emergency Numbers */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 border border-slate-800">
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert className="w-5 h-5 text-red-500" />
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
            Rwanda Emergency Toll-Free Numbers
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 bg-slate-800/80 rounded-2xl border border-slate-700">
            <span className="text-[11px] text-slate-400">Police Emergency</span>
            <div className="text-lg font-black text-white mt-0.5">112</div>
          </div>
          <div className="p-3 bg-slate-800/80 rounded-2xl border border-slate-700">
            <span className="text-[11px] text-slate-400">SAMU Medical / Ambulance</span>
            <div className="text-lg font-black text-white mt-0.5">912</div>
          </div>
          <div className="p-3 bg-slate-800/80 rounded-2xl border border-slate-700">
            <span className="text-[11px] text-slate-400">Fire Brigade</span>
            <div className="text-lg font-black text-white mt-0.5">111</div>
          </div>
          <div className="p-3 bg-slate-800/80 rounded-2xl border border-slate-700">
            <span className="text-[11px] text-slate-400">Traffic Police</span>
            <div className="text-lg font-black text-white mt-0.5">113</div>
          </div>
        </div>
      </div>

      {/* Add Service Modal (Premium Only) */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Post Student Service</h3>
                  <p className="text-xs text-slate-500">Premium Member Service Listing</p>
                </div>
              </div>
              <button
                onClick={() => setAddModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateService} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                  Service Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. English & Kinyarwanda Academic Writing Tutor"
                  value={newServiceForm.title}
                  onChange={(e) => setNewServiceForm({ ...newServiceForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={newServiceForm.category}
                    onChange={(e) => setNewServiceForm({ ...newServiceForm, category: e.target.value })}
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  >
                    {serviceCategories.filter(c => c !== 'All').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={newServiceForm.location}
                    onChange={(e) => setNewServiceForm({ ...newServiceForm, location: e.target.value })}
                    placeholder="e.g. Kigali (ULK / Online)"
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Rate (RWF) *
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="15000"
                    value={newServiceForm.price}
                    onChange={(e) => setNewServiceForm({ ...newServiceForm, price: e.target.value })}
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Billing Unit
                  </label>
                  <input
                    type="text"
                    placeholder="per hour / per trip"
                    value={newServiceForm.price_unit}
                    onChange={(e) => setNewServiceForm({ ...newServiceForm, price_unit: e.target.value })}
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={newServiceForm.contact_phone}
                    onChange={(e) => setNewServiceForm({ ...newServiceForm, contact_phone: e.target.value })}
                    placeholder="+250 788 123 456"
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={newServiceForm.contact_email}
                    onChange={(e) => setNewServiceForm({ ...newServiceForm, contact_email: e.target.value })}
                    placeholder="student@rwanda.ac.rw"
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe your student service, availability, experience, or what you bring..."
                  value={newServiceForm.description}
                  onChange={(e) => setNewServiceForm({ ...newServiceForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingService}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {submittingService ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{submittingService ? 'Publishing...' : 'Publish Service Listing'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contact Provider Modal */}
      {contactModalService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Contact {contactModalService.provider_name}
                </h3>
                <p className="text-xs text-slate-500">{contactModalService.title}</p>
              </div>
              <button
                onClick={() => setContactModalService(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {contactSent ? (
              <div className="py-6 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <Check className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-slate-800 dark:text-white">Message Sent!</h4>
                <p className="text-xs text-slate-500">The provider has been notified via phone & email.</p>
              </div>
            ) : (
              <form onSubmit={handleSendContact} className="space-y-4">
                <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Rate:</span>
                    <span className="font-bold text-blue-600">{Number(contactModalService.price).toLocaleString()} RWF {contactModalService.price_unit}</span>
                  </div>
                  {contactModalService.contact_phone && (
                    <div className="flex items-center justify-between text-slate-500">
                      <span>Direct Call:</span>
                      <a href={`tel:${contactModalService.contact_phone}`} className="font-semibold text-emerald-600 hover:underline">
                        {contactModalService.contact_phone}
                      </a>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
                    Your Message
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setContactModalService(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingContact}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    {sendingContact ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PhoneCall className="w-3.5 h-3.5" />}
                    <span>{sendingContact ? 'Sending...' : 'Send Inquiry'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ReportModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        itemId={reportTarget?.id}
        itemType="service"
        itemTitle={reportTarget?.title}
      />
      {PremiumModal}
    </div>
  );
}
