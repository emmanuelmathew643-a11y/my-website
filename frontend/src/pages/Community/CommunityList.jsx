import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useFavorites } from '../../hooks/useFavorites';
import { usePremium } from '../../hooks/usePremium';
import { useToast } from '../Admin/components/AdminUI';
import {
  Users,
  Plus,
  Heart,
  Search,
  Check,
  MessageSquare,
  Crown,
  Clock,
  ShieldCheck,
  Lock,
  PhoneCall,
  UserPlus
} from 'lucide-react';

export default function CommunityList() {
  const navigate = useNavigate();
  const toast = useToast();
  const { requirePremium, PremiumModal } = usePremium();
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const { favoriteIds, toggleFavorite } = useFavorites();

  const categories = ['All', 'Study Groups', 'Social', 'Tech', 'Sports', 'Culture', 'General'];

  const fetchCommunities = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (category && category !== 'All') params.category = category;

      const res = await api.get('/community', { params });
      if (res.data.success) {
        setCommunities(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommunities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const handleJoinAction = async (e, c) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (c.is_member) {
        if (c.is_admin) {
          navigate(`/community/${c.id}`);
          return;
        }
        await api.post(`/community/${c.id}/leave`);
        toast.info('Left the group.');
      } else if (c.join_status === 'pending') {
        await api.delete(`/community/${c.id}/join`);
        toast.info('Join request canceled.');
      } else {
        const res = await api.post(`/community/${c.id}/join`);
        toast.success(res.data?.data?.message || 'Join request sent to group admin!');
      }
      fetchCommunities();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update membership');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Student Communities 👥</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create private student groups, approve members, share study files &amp; videos, and hop on group calls.
          </p>
        </div>
        <button
          onClick={() => requirePremium(() => navigate('/community/create'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Group</span>
          <Crown className="w-3.5 h-3.5 text-amber-300" />
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              category === c
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && fetchCommunities()}
          placeholder="Search groups by name..."
          className="w-full pl-10 pr-4 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white shadow-sm"
        />
      </div>

      {/* Communities Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-3xl h-56 animate-pulse border border-slate-100 dark:border-slate-700" />
          ))}
        </div>
      ) : communities.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-lg mx-auto">
          <Users className="w-16 h-16 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">No communities found</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">Start your own student circle right now!</p>
          <Link
            to="/community/create"
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold inline-block"
          >
            Create Group
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {communities.map((c) => (
            <div
              key={c.id}
              className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-extrabold flex items-center justify-center text-lg shadow-md shadow-blue-500/20 shrink-0">
                      {c.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-base text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors line-clamp-1">
                        {c.name}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span className="inline-block px-2 py-0.5 text-[10px] font-semibold bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-300 rounded-md">
                          {c.category}
                        </span>
                        {c.is_admin && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 rounded-md">
                            <ShieldCheck className="w-3 h-3" /> Admin
                          </span>
                        )}
                        {c.pending_requests_count > 0 && (
                          <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 rounded-md">
                            {c.pending_requests_count} pending
                          </span>
                        )}
                        {c.is_member && c.has_active_call && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 rounded-md animate-pulse">
                            <PhoneCall className="w-2.5 h-2.5" /> Call live
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={(e) => toggleFavorite(e, c.id, 'community')}
                    className="p-1.5 text-slate-400 hover:text-red-500 transition-colors shrink-0"
                  >
                    <Heart className={`w-4 h-4 transition-colors ${favoriteIds.has(c.id) ? 'fill-red-500 text-red-500' : ''}`} />
                  </button>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 line-clamp-2 leading-relaxed">
                  {c.description || 'Welcome to our student group! Request access to collaborate and chat.'}
                </p>

                <div className="flex items-center gap-2 text-xs text-slate-400 mt-4">
                  <Users className="w-3.5 h-3.5" />
                  <span>{c.member_count} {c.member_count === 1 ? 'Member' : 'Members'}</span>
                  {!c.is_member && (
                    <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-slate-400">
                      <Lock className="w-3 h-3" /> Admin approval
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-3">
                <button
                  onClick={(e) => handleJoinAction(e, c)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                    c.is_member
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                      : c.join_status === 'pending'
                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-white'
                  }`}
                >
                  {c.is_member ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{c.is_admin ? 'Group Admin' : 'Joined'}</span>
                    </>
                  ) : c.join_status === 'pending' ? (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>Pending</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Request Join</span>
                    </>
                  )}
                </button>

                <Link
                  to={`/community/${c.id}`}
                  className="px-4 py-2 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-600 hover:text-white text-blue-600 dark:text-blue-400 text-xs font-bold rounded-xl transition flex items-center gap-1"
                >
                  {c.is_member ? <MessageSquare className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{c.is_member ? 'Open Chat →' : 'View Group →'}</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
      {PremiumModal}
    </div>
  );
}
