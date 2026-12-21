import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useFavorites } from '../hooks/useFavorites';
import { usePremium } from '../hooks/usePremium';
import { useAuth } from '../context/AuthContext';
import {
  Home as HomeIcon,
  MapPin,
  Heart,
  Search,
  Phone,
  Mail,
  Building,
  Bed,
  Bath,
  Tag,
  Trash2,
  Crown
} from 'lucide-react';

export default function Sales() {
  const { user } = useAuth();
  const { requirePremium, PremiumModal } = usePremium();
  const navigate = useNavigate();
  const [houses, setHouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [rooms, setRooms] = useState('');
  const { favoriteIds, toggleFavorite } = useFavorites();

  const fetchHouses = async () => {
    setLoading(true);
    try {
      const params = { type: 'For Sale' };
      if (search) params.search = search;
      if (location) params.location = location;
      if (minPrice) params.minPrice = minPrice;
      if (maxPrice) params.maxPrice = maxPrice;
      if (rooms) params.rooms = rooms;

      const res = await api.get('/housing', { params });
      if (res.data.success) {
        setHouses(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHouses();
  }, [location, rooms]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchHouses();
  };

  const handleDelete = (id) => {
    requirePremium(async () => {
      if (!window.confirm('Delete this property listing?')) return;
      try {
        await api.delete(`/housing/${id}`);
        setHouses((prev) => prev.filter((h) => h.id !== id));
      } catch (err) {
        alert(err.response?.data?.error || 'Failed to delete listing');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Houses for Sale 🏷️</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Browse properties available for purchase across Rwanda. View prices, details, and contact the owner directly.
          </p>
        </div>
        <button
          onClick={() => requirePremium(() => navigate('/housing/add'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/30 transition-all self-start sm:self-auto"
        >
          <Tag className="w-4 h-4" />
          <span>List Property for Sale</span>
          <Crown className="w-3.5 h-3.5 text-amber-300" />
        </button>
      </div>

      {/* Filter Bar */}
      <form onSubmit={handleSearchSubmit} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or neighborhood..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          />
        </div>

        <div>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          >
            <option value="">All Locations</option>
            <option value="Kigali">Kigali</option>
            <option value="Huye">Huye</option>
            <option value="Musanze">Musanze</option>
            <option value="Rubavu">Rubavu</option>
            <option value="Rwamagana">Rwamagana</option>
          </select>
        </div>

        <div className="flex gap-2">
          <input
            type="number"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min RWF"
            className="w-1/2 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          />
          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max RWF"
            className="w-1/2 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          />
        </div>

        <div>
          <select
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          >
            <option value="">Any Bedrooms</option>
            <option value="1">1+ Bedrooms</option>
            <option value="2">2+ Bedrooms</option>
            <option value="3">3+ Bedrooms</option>
            <option value="4">4+ Bedrooms</option>
          </select>
        </div>

        <button
          type="submit"
          className="px-4 py-2 bg-slate-900 dark:bg-slate-700 hover:bg-black text-white text-xs font-semibold rounded-xl transition flex items-center justify-center gap-2"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
        </button>
      </form>

      {/* Grid of Houses for Sale */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-2xl h-80 animate-pulse border border-slate-100 dark:border-slate-700" />
          ))}
        </div>
      ) : houses.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-lg mx-auto">
          <HomeIcon className="w-16 h-16 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">No houses for sale match your search</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Try adjusting your filters or check back later for new listings.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setLocation('');
              setMinPrice('');
              setMaxPrice('');
              setRooms('');
              fetchHouses();
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {houses.map((house) => {
            let amenities = [];
            try {
              amenities = typeof house.amenities === 'string' ? JSON.parse(house.amenities) : house.amenities;
            } catch (e) {
              amenities = [];
            }

            return (
              <div
                key={house.id}
                className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col group"
              >
                {/* Image Banner */}
                <div className="relative h-48 bg-gradient-to-tr from-emerald-900 to-slate-700 flex items-center justify-center overflow-hidden">
                  <Building className="w-16 h-16 text-slate-500 stroke-[1.2]" />
                  <div className="absolute top-3 left-3 px-3 py-1 bg-emerald-600 text-white text-[11px] font-bold rounded-lg uppercase tracking-wider">
                    For Sale
                  </div>
                  <button
                    onClick={(e) => toggleFavorite(e, house.id, 'housing')}
                    className="absolute top-3 right-3 p-2 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm text-slate-700 dark:text-slate-200 hover:text-red-500 transition-colors shadow-sm"
                    title="Save to favorites"
                  >
                    <Heart className={`w-4 h-4 transition-colors ${favoriteIds.has(house.id) ? 'fill-red-500 text-red-500' : ''}`} />
                  </button>
                  <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/60 backdrop-blur-md rounded-lg text-white font-extrabold text-sm">
                    {Number(house.price).toLocaleString()} RWF
                  </div>
                </div>

                {/* Details */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white line-clamp-1 group-hover:text-blue-600 transition-colors">
                      {house.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span>{house.area ? `${house.area}, ${house.location}` : house.location}</span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 line-clamp-2 leading-relaxed">
                      {house.description}
                    </p>

                    {/* Features */}
                    <div className="flex flex-wrap gap-2 mt-4">
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 font-medium">
                        <Bed className="w-3 h-3" />
                        {house.rooms} {house.rooms === 1 ? 'Bedroom' : 'Bedrooms'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 font-medium">
                        <Bath className="w-3 h-3" />
                        {house.bathrooms} {house.bathrooms === 1 ? 'Bath' : 'Baths'}
                      </span>
                      {amenities?.slice(0, 2).map((a, i) => (
                        <span key={i} className="text-[11px] px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium">
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Owner Contact */}
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs text-slate-400">Owner: {house.owner_name || 'Seller'}</span>
                      <div className="flex items-center gap-2">
                        {user?.id === house.user_id && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDelete(house.id); }}
                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                            title="Delete listing (Premium)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <Link
                          to={`/housing/${house.id}`}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1"
                        >
                          View Details →
                        </Link>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {house.contact_phone && (
                        <a
                          href={`tel:${house.contact_phone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition"
                        >
                          <Phone className="w-3 h-3" />
                          <span>Call</span>
                        </a>
                      )}
                      {house.contact_email && (
                        <a
                          href={`mailto:${house.contact_email}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-[11px] font-semibold rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/40 transition"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Email</span>
                        </a>
                      )}
                      <button
                        onClick={(e) => toggleFavorite(e, house.id, 'housing')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg transition ${
                          favoriteIds.has(house.id)
                            ? 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400'
                            : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <Heart className={`w-3 h-3 ${favoriteIds.has(house.id) ? 'fill-red-500' : ''}`} />
                        <span>{favoriteIds.has(house.id) ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {PremiumModal}
    </div>
  );
}
