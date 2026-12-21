import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useToast } from './Admin/components/AdminUI';
import {
  Heart,
  Home,
  ShoppingCart,
  Users,
  Award,
  Trash2,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

export default function Favorites() {
  const toast = useToast();
  const [favoritesData, setFavoritesData] = useState({
    housing: [],
    marketplace: [],
    community: [],
    opportunity: []
  });
  const [activeTab, setActiveTab] = useState('housing');
  const [loading, setLoading] = useState(true);

  const fetchFavorites = async () => {
    try {
      const res = await api.get('/favorites');
      if (res.data.success) {
        setFavoritesData(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, []);

  const handleRemove = async (favoriteId) => {
    try {
      await api.delete(`/favorites/${favoriteId}`);
      fetchFavorites();
    } catch (err) {
      toast.error('Failed to remove item');
    }
  };

  const tabs = [
    { id: 'housing', label: 'Houses', icon: Home, count: favoritesData.housing?.length || 0 },
    { id: 'marketplace', label: 'Marketplace', icon: ShoppingCart, count: favoritesData.marketplace?.length || 0 },
    { id: 'community', label: 'Communities', icon: Users, count: favoritesData.community?.length || 0 },
    { id: 'opportunity', label: 'Opportunities', icon: Award, count: favoritesData.opportunity?.length || 0 },
  ];

  const currentList = favoritesData[activeTab] || [];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500">
          <Heart className="w-6 h-6 fill-rose-500 text-rose-500" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Saved / Favorites ❤️</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quickly access your bookmarked houses, study groups, market products, and job listings.
          </p>
        </div>
      </div>

      {/* Categorized Tab Bar */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === tab.id ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Items List */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading saved items...</div>
      ) : currentList.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-md mx-auto">
          <Heart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-white">No saved items in this section</h3>
          <p className="text-xs text-slate-400 mt-1 mb-4">
            Click the heart icon on any {activeTab} listing to add it here.
          </p>
          <Link
            to={`/${activeTab}`}
            className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-xl inline-block"
          >
            Explore {activeTab}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentList.map((fav) => {
            const item = fav.item;
            let linkTarget = '/';
            if (activeTab === 'housing') linkTarget = `/housing/${item.id}`;
            else if (activeTab === 'marketplace') linkTarget = `/marketplace/${item.id}`;
            else if (activeTab === 'community') linkTarget = `/community/${item.id}`;
            else if (activeTab === 'opportunity') linkTarget = `/opportunities/${item.id}`;

            return (
              <div
                key={fav.id}
                className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4 hover:border-blue-200 transition-colors group"
              >
                <div className="space-y-1">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors line-clamp-1">
                    {item.title || item.name}
                  </h4>

                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    {item.price && (
                      <span className="font-bold text-blue-600 dark:text-blue-400">
                        {Number(item.price).toLocaleString()} RWF
                      </span>
                    )}
                    {item.location && <span>• {item.location}</span>}
                    {item.company && <span>• {item.company}</span>}
                    {item.category && <span>• {item.category}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={linkTarget}
                    className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white transition"
                    title="Open Details"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Link>

                  <button
                    onClick={() => handleRemove(fav.id)}
                    className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 transition"
                    title="Remove Favorite"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
