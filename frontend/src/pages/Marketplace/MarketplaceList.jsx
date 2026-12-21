import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useFavorites } from '../../hooks/useFavorites';
import { usePremium } from '../../hooks/usePremium';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import { ShoppingCart, Plus, Heart, Search, Filter, Tag, Trash2, Crown, Store, MapPin, PiggyBank, ChevronDown, ChevronUp, X, ExternalLink, Package } from 'lucide-react';

// Real markets in Rwanda (Kigali first) with what they mainly sell and where to find cheap things.
const RWANDA_MARKETS = [
  {
    name: 'Kimironko Market',
    location: 'Kimironko, Gasabo District (near the airport road)',
    sells: 'Fresh fruit & vegetables, kitenge fabrics, second-hand clothes, shoes, souvenirs and crafts',
    bestFor: 'Cheapest place for fabrics and Rwandan souvenirs — always negotiate the price.',
    city: 'Kigali',
  },
  {
    name: 'Nyabugogo Market',
    location: 'Nyabugogo, Nyarugenge District (beside the main bus park)',
    sells: 'Fresh produce, fruit, second-hand clothing, household goods',
    bestFor: 'Cheapest fresh food and second-hand clothes — shop early morning for the best deals.',
    city: 'Kigali',
  },
  {
    name: 'Gikondo Market',
    location: 'Gikondo, Kicukiro District',
    sells: 'Second-hand clothes (caguwa), fresh produce, meat, general goods',
    bestFor: 'The go-to market for very cheap second-hand clothing.',
    city: 'Kigali',
  },
  {
    name: 'Muhima Market',
    location: 'Muhima, Nyarugenge District',
    sells: 'Fresh vegetables, fruit, meat, household items',
    bestFor: 'Cheap meat and fresh produce close to the city centre.',
    city: 'Kigali',
  },
  {
    name: 'Nyamirambo (Biryogo) Market',
    location: 'Nyamirambo, Nyarugenge District',
    sells: 'Clothing, shoes, food, household goods, phone accessories',
    bestFor: 'Cheap shoes and clothing; it gets busy and lively in the evening.',
    city: 'Kigali',
  },
  {
    name: 'Kimisagara Market',
    location: 'Kimisagara, Nyarugenge District',
    sells: 'Second-hand clothing, fresh produce, small household items',
    bestFor: 'Very cheap second-hand clothes and everyday produce.',
    city: 'Kigali',
  },
  {
    name: 'Gatenga Market',
    location: 'Gatenga, Kicukiro District',
    sells: 'Fresh produce, second-hand clothes, charcoal, general goods',
    bestFor: 'Cheap daily groceries for students living in Kicukiro.',
    city: 'Kigali',
  },
  {
    name: 'Nyarutarama Market',
    location: 'Nyarutarama, Gasabo District',
    sells: 'Fresh produce, meat, imported groceries',
    bestFor: 'Cleaner but pricier — best for quality meat and vegetables.',
    city: 'Kigali',
  },
  {
    name: 'Makuza Peace Plaza & CHIC (City Centre)',
    location: 'Downtown Kigali, Nyarugenge District',
    sells: 'Electronics, phones, laptops, accessories, office supplies',
    bestFor: 'Compare prices across the shops to get the cheapest electronics deal.',
    city: 'Kigali',
  },
  {
    name: 'Musanze Market',
    location: 'Musanze, Northern Province',
    sells: 'Fresh produce, potatoes, crafts and souvenirs',
    bestFor: 'Cheap farm-fresh produce in the north.',
    city: 'Other',
  },
  {
    name: 'Huye (Butare) Market',
    location: 'Huye, Southern Province',
    sells: 'Fresh produce, food staples, household goods',
    bestFor: 'Cheap shopping for students on the Huye campus.',
    city: 'Other',
  },
  {
    name: 'Mbare Market',
    location: 'Mbare, Huye District, Southern Province',
    sells: 'Sweet potatoes, produce and livestock',
    bestFor: 'Famous for the cheapest sweet potatoes in the country.',
    city: 'Other',
  },
];

export default function MarketplaceList() {
  const { user } = useAuth();
  const { marketplaceCategories } = useSettings();
  const toast = useToast();
  const confirm = useConfirm();
  const { requirePremium, PremiumModal } = usePremium();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState('all'); // 'all' | 'mine'
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState('');
  const [showMarkets, setShowMarkets] = useState(true);
  const [marketRegion, setMarketRegion] = useState('Kigali');
  const [activeMarket, setActiveMarket] = useState(null);
  const { favoriteIds, toggleFavorite } = useFavorites();

  const categories = ['All', ...(marketplaceCategories?.length ? marketplaceCategories : ['Electronics', 'Books', 'Furniture', 'Clothing', 'Stationery', 'Appliances', 'Other'])];

  const fetchProducts = async () => {
    setLoading(true);
    try {
      if (viewMode === 'mine') {
        const res = await api.get('/marketplace/mine');
        if (res.data.success) setProducts(res.data.data || []);
        return;
      }

      const params = {};
      if (search) params.search = search;
      if (category && category !== 'All') params.category = category;
      if (condition) params.condition = condition;

      const res = await api.get('/marketplace', { params });
      if (res.data.success) {
        setProducts(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, condition, viewMode]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchProducts();
  };

  const handleDelete = (id) => {
    requirePremium(async () => {
      if (!(await confirm({ title: 'Delete product', message: 'Delete this product listing?', tone: 'danger' }))) return;
      try {
        await api.delete(`/marketplace/${id}`);
        setProducts((prev) => prev.filter((p) => p.id !== id));
        toast.success('Product deleted.');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to delete listing');
      }
    });
  };

  const filteredMarkets = marketRegion === 'Kigali'
    ? RWANDA_MARKETS.filter((m) => m.city === 'Kigali')
    : RWANDA_MARKETS;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Student Marketplace 🛍️</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Buy and sell secondhand textbooks, laptops, desks, and essentials at fair student prices.
          </p>
        </div>
        <button
          onClick={() => requirePremium(() => navigate('/marketplace/add'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Post an Item for Sale</span>
          <Crown className="w-3.5 h-3.5 text-amber-300" />
        </button>
      </div>

      {/* Category Pills & My Listings toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => { setViewMode('all'); setCategory(c === 'All' ? '' : c); }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                viewMode === 'all' && (category === c || (c === 'All' && !category))
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        {user && (
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'mine' ? 'all' : 'mine')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              viewMode === 'mine'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>My Listings</span>
          </button>
        )}
      </div>

      {/* Search and Filters */}
      <form onSubmit={handleSearchSubmit} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search HP laptop, calculus book, desk..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          />
        </div>

        <select
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
        >
          <option value="">Any Condition</option>
          <option value="New">Brand New</option>
          <option value="Used - Like New">Used - Like New</option>
          <option value="Used - Good">Used - Good</option>
          <option value="Used - Fair">Used - Fair</option>
        </select>

        <button
          type="submit"
          className="px-5 py-2 bg-slate-900 dark:bg-slate-700 hover:bg-black text-white text-xs font-semibold rounded-xl transition flex items-center justify-center gap-2"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Filter</span>
        </button>
      </form>

      {/* Products Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-2xl h-72 animate-pulse border border-slate-100 dark:border-slate-700" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-lg mx-auto">
          <ShoppingCart className="w-16 h-16 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">No products found</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">Be the first to list items in this category!</p>
          <button
            onClick={() => requirePremium(() => navigate('/marketplace/add'))}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            List an Item
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((p) => {
            let images = [];
            try {
              images = typeof p.images === 'string' ? JSON.parse(p.images) : (p.images || []);
              if (!Array.isArray(images)) images = [];
            } catch {
              images = [];
            }
            const firstImg = images[0];
            const imgSrc = typeof firstImg === 'string' ? firstImg : firstImg?.url || null;

            return (
            <div
              key={p.id}
              className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col group"
            >
              <div className="relative h-44 bg-gradient-to-tr from-slate-900 to-slate-700 flex items-center justify-center overflow-hidden">
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={p.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <ShoppingCart className="w-14 h-14 text-slate-500 stroke-[1.2]" />
                )}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                  <span className="px-2.5 py-1 bg-purple-600 text-white text-[10px] font-bold rounded-lg uppercase">
                    {p.category}
                  </span>
                  {viewMode === 'mine' && (
                    <span className={`px-2 py-1 text-[10px] font-bold rounded-lg uppercase ${
                      p.status === 'pending'
                        ? 'bg-amber-500 text-white'
                        : p.status === 'rejected'
                          ? 'bg-rose-600 text-white'
                          : p.status === 'sold'
                            ? 'bg-slate-700 text-white'
                            : 'bg-emerald-600 text-white'
                    }`}>
                      {p.status === 'pending' ? 'Pending Review' : (p.status || 'Published')}
                    </span>
                  )}
                </div>
                <button
                  onClick={(e) => toggleFavorite(e, p.id, 'marketplace')}
                  className="absolute top-3 right-3 p-2 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm text-slate-700 dark:text-slate-200 hover:text-red-500 transition-colors shadow-sm"
                >
                  <Heart className={`w-3.5 h-3.5 transition-colors ${favoriteIds.has(p.id) ? 'fill-red-500 text-red-500' : ''}`} />
                </button>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <span>{p.location || 'Kigali'}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {p.condition}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1 group-hover:text-blue-600 transition-colors">
                    {p.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                  <div className="mt-3 text-base font-extrabold text-blue-600 dark:text-blue-400">
                    {Number(p.price).toLocaleString()} RWF
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">By {p.seller_name || 'Student'}</span>
                  <div className="flex items-center gap-2">
                    {user?.id === p.user_id && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                        title="Delete listing (Premium)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <Link
                      to={`/marketplace/${p.id}`}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                    >
                      View Details →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Markets in Rwanda Guide */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
        <button
          onClick={() => setShowMarkets((s) => !s)}
          className="w-full flex items-center justify-between gap-3 p-5 text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">Markets in Rwanda 🏪</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Where to find cheap things — market names, locations and what each market mainly sells.
              </p>
            </div>
          </div>
          {showMarkets ? <ChevronUp className="w-5 h-5 text-slate-400 flex-shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 flex-shrink-0" />}
        </button>

        {showMarkets && (
          <div className="px-5 pb-5 space-y-4">
            <div className="flex items-center gap-2">
              {['Kigali', 'All Rwanda'].map((r) => (
                <button
                  key={r}
                  onClick={() => setMarketRegion(r)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                    marketRegion === r
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMarkets.map((m) => (
                <div key={m.name} className="rounded-2xl border border-slate-100 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-900/40 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{m.name}</h3>
                    <div className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
                      <span>{m.location}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <Store className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                    <span><span className="font-semibold text-slate-700 dark:text-slate-200">Mainly sells: </span>{m.sells}</span>
                  </div>
                  <div className="flex items-start gap-1.5 text-xs rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 p-2.5">
                    <PiggyBank className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <span><span className="font-semibold">Cheap tip: </span>{m.bestFor}</span>
                  </div>
                  <button
                    onClick={() => requirePremium(() => setActiveMarket(m))}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-black text-white text-xs font-semibold transition"
                  >
                    <Crown className="w-3.5 h-3.5 text-amber-300" />
                    <span>View details</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Market Detail Modal (Premium) */}
      {activeMarket && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setActiveMarket(null)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-2xl max-h-[88vh] overflow-y-auto border border-slate-100 dark:border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-gradient-to-br from-emerald-700 via-teal-700 to-slate-900 p-6 pr-14 text-white">
              <button
                onClick={() => setActiveMarket(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-black/35 hover:bg-black/55 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-bold uppercase mb-2">
                <Crown className="w-3 h-3" /> Local Market Guide
              </div>
              <h2 className="text-xl font-extrabold text-white">{activeMarket.name}</h2>
              <div className="flex items-start gap-1.5 text-xs text-white/90 mt-1">
                <MapPin className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>{activeMarket.location}</span>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700">
                  <Store className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span><span className="font-semibold">Mainly sells: </span>{activeMarket.sells}</span>
                </div>
                <div className="flex items-start gap-2.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 p-3">
                  <PiggyBank className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span><span className="font-semibold">Cheap tip: </span>{activeMarket.bestFor}</span>
                </div>
              </div>

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${activeMarket.name}, Rwanda`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition"
              >
                <MapPin className="w-4 h-4" />
                <span>Open real location in Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
      {PremiumModal}
    </div>
  );
}
