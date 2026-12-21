import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { usePremium } from '../../hooks/usePremium';
import { useToast } from '../Admin/components/AdminUI';
import { ArrowLeft, Users, Plus, Crown, Lock, Sparkles } from 'lucide-react';

export default function CreateGroup() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isPremium, PremiumModal, openPremium } = usePremium();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'Study Groups',
  });

  const categories = ['Study Groups', 'Social', 'Tech', 'Sports', 'Culture', 'General'];

  if (!isPremium) {
    return (
      <div className="max-w-xl mx-auto space-y-6">
        <button
          onClick={() => navigate('/community')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Communities</span>
        </button>

        <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 sm:p-12 border border-slate-100 dark:border-slate-700 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
            <Crown className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Premium Feature Locked</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Creating communities and student circles is exclusive to Premium members. Upgrade now to launch your group and connect students.
          </p>
          <button
            onClick={openPremium}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-amber-500/30 transition"
          >
            <Sparkles className="w-4 h-4" />
            Upgrade to Premium
          </button>
          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <Lock className="w-3 h-3" />
            <span>Premium also unlocks Housing, Marketplace, Opportunities & Services</span>
          </div>
        </div>
        {PremiumModal}
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/community', formData);
      if (res.data.success) {
        navigate(`/community/${res.data.data.id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/community')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Communities</span>
      </button>

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Create a Community 🌟</h1>
          <p className="text-xs text-slate-500 mt-1">Start a space for your class, interest club, or campus initiative.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Community Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. ULK Computer Science Class of 2026"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">
              Description & Purpose
            </label>
            <textarea
              rows={4}
              required
              placeholder="Explain the goal of this group, study topics, guidelines, meeting schedules..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{loading ? 'Creating...' : 'Create & Launch Group'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
