import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useFavorites } from '../../hooks/useFavorites';
import { usePremium } from '../../hooks/usePremium';
import { useAuth } from '../../context/AuthContext';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import {
  Award,
  Plus,
  Heart,
  Search,
  Filter,
  MapPin,
  Clock,
  Briefcase,
  Trash2,
  Crown,
  ExternalLink
} from 'lucide-react';

export default function OpportunitiesList() {
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { requirePremium, PremiumModal } = usePremium();
  const navigate = useNavigate();
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const { favoriteIds, toggleFavorite } = useFavorites();

  const types = ['All', 'Scholarship', 'Internship', 'Part-time', 'Full-time', 'Contract', 'Volunteer'];

  const fetchOpps = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (type && type !== 'All') params.type = type;

      const res = await api.get('/opportunities', { params });
      if (res.data.success) {
        setOpportunities(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOpps();
  }, [type]);

  const handleDelete = (id) => {
    requirePremium(async () => {
      if (!(await confirm({ title: 'Delete opportunity', message: 'Delete this opportunity listing?', tone: 'danger' }))) return;
      try {
        await api.delete(`/opportunities/${id}`);
        setOpportunities((prev) => prev.filter((o) => o.id !== id));
        toast.success('Opportunity deleted.');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to delete listing');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Student Opportunities 🚀</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-life internships, part-time jobs, campus ambassadors, and tech graduate roles in Rwanda.
          </p>
        </div>
        <button
          onClick={() => requirePremium(() => navigate('/opportunities/add'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Post an Opportunity</span>
          <Crown className="w-3.5 h-3.5 text-amber-300" />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {types.map((t) => (
          <button
            key={t}
            onClick={() => setType(t === 'All' ? '' : t)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              (type === t || (t === 'All' && !type))
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchOpps();
        }}
        className="bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex gap-3 max-w-lg"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, company, skills..."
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

      {/* Opportunities Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-3xl h-60 animate-pulse border border-slate-100 dark:border-slate-700" />
          ))}
        </div>
      ) : opportunities.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-lg mx-auto">
          <Award className="w-16 h-16 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">No opportunities found</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">Post a student role to connect with talent!</p>
          <button
            onClick={() => requirePremium(() => navigate('/opportunities/add'))}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Post Opportunity
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {opportunities.map((opp) => (
            <div
              key={opp.id}
              className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 font-extrabold flex items-center justify-center text-lg border border-indigo-100 dark:border-indigo-900">
                      {opp.company.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                        {opp.title}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">{opp.company}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {opp.external_url && (
                      <a
                        href={opp.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"
                        title="Open official application page"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      onClick={(e) => toggleFavorite(e, opp.id, 'opportunity')}
                      className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Heart className={`w-4 h-4 transition-colors ${favoriteIds.has(opp.id) ? 'fill-red-500 text-red-500' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <span className="px-2.5 py-1 text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-lg">
                    {opp.type}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{opp.location} {opp.remote_possible ? '(Remote)' : ''}</span>
                  </span>
                  {opp.salary && (
                    <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-lg">
                      {opp.salary}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 line-clamp-2 leading-relaxed">
                  {opp.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  <span>Deadline: {opp.deadline || 'Open'}</span>
                </div>

                <div className="flex items-center gap-2">
                  {user?.id === opp.user_id && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(opp.id); }}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                      title="Delete listing (Premium)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <Link
                    to={`/opportunities/${opp.id}`}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    View Details & Apply →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {PremiumModal}
    </div>
  );
}
