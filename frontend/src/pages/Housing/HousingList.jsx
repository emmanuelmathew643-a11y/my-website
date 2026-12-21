import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../utils/api';
import { useFavorites } from '../../hooks/useFavorites';
import { usePremium } from '../../hooks/usePremium';
import { useAuth } from '../../context/AuthContext';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import { Building, MapPin, Plus, Heart, Search, Filter, Users, Phone, Trash2, Crown, Mail, MessageCircle, Loader2, GraduationCap, Video, Tag } from 'lucide-react';

export default function HousingList() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { requirePremium, PremiumModal } = usePremium();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuerySearch = searchParams.get('search') || '';
  const initialType = searchParams.get('type') === 'sale' ? 'For Sale' : (searchParams.get('tab') === 'mine' ? 'mine' : 'all');
  const [activeTab, setActiveTab] = useState(initialType); // 'all' | 'For Rent' | 'For Sale' | 'mine'
  const [houses, setHouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(initialQuerySearch);
  const [location, setLocation] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [rooms, setRooms] = useState('');
  const [roommateUni, setRoommateUni] = useState('');
  const [roommateLoc, setRoommateLoc] = useState('');
  const [roommateBudget, setRoommateBudget] = useState('');
  const [roommateDate, setRoommateDate] = useState('');
  const [roommateResults, setRoommateResults] = useState([]);
  const [roommateLoading, setRoommateLoading] = useState(false);
  const [roommateSearched, setRoommateSearched] = useState(false);
  const [lookingForRoommate, setLookingForRoommate] = useState(false);
  const { favoriteIds, toggleFavorite } = useFavorites();

  const fetchHouses = async (searchOverride, tabOverride) => {
    setLoading(true);
    try {
      const tab = tabOverride !== undefined ? tabOverride : activeTab;
      if (tab === 'mine') {
        const res = await api.get('/housing/mine');
        if (res.data.success) setHouses(res.data.data || []);
        return;
      }

      const q = searchOverride !== undefined ? searchOverride : search;
      const params = {};
      if (q) params.search = q;
      if (location) params.location = location;
      if (minPrice) params.minPrice = minPrice;
      if (maxPrice) params.maxPrice = maxPrice;
      if (rooms) params.rooms = rooms;
      if (tab === 'For Rent' || tab === 'For Sale') params.type = tab;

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
    const urlSearch = searchParams.get('search') || '';
    const urlType = searchParams.get('type') === 'sale' ? 'For Sale' : (searchParams.get('tab') === 'mine' ? 'mine' : activeTab);
    if (urlSearch !== search) setSearch(urlSearch);
    if (urlType !== activeTab) setActiveTab(urlType);
    fetchHouses(urlSearch, urlType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    fetchHouses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, rooms, activeTab]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (search.trim()) {
      setSearchParams({ search: search.trim() });
    } else {
      setSearchParams({});
      fetchHouses('');
    }
  };

  const handleDelete = (id) => {
    requirePremium(async () => {
      if (!(await confirm({ title: 'Delete listing', message: 'Delete this housing listing?', tone: 'danger' }))) return;
      try {
        await api.delete(`/housing/${id}`);
        setHouses((prev) => prev.filter((h) => h.id !== id));
        toast.success('Housing listing deleted.');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to delete listing');
      }
    });
  };

  // Prefill the Roommate Finder from the signed-in user's profile
  useEffect(() => {
    if (user) {
      setLookingForRoommate(!!user.looking_for_roommate);
      if (user.university) setRoommateUni(user.university);
      if (user.city) setRoommateLoc(user.city);
      if (user.roommate_budget) setRoommateBudget(user.roommate_budget);
    }
  }, [user]);

  const formatDate = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Opt in / out of the roommate list (saved on the user's profile)
  const handleToggleRoommate = async (e) => {
    const value = e.target.checked;
    if (!user) {
      navigate('/login');
      return;
    }
    setLookingForRoommate(value);
    try {
      await updateUser({
        looking_for_roommate: value,
        roommate_budget: value ? (roommateBudget || undefined) : undefined,
        roommate_move_in: value ? (roommateDate || undefined) : undefined,
      });
    } catch (err) {
      console.error(err);
      setLookingForRoommate(!value);
    }
  };

  const handleFindRoommates = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setRoommateLoading(true);
    setRoommateSearched(true);
    try {
      const params = {};
      if (roommateUni) params.university = roommateUni;
      if (roommateLoc) params.location = roommateLoc;
      if (roommateBudget) params.budget = roommateBudget;
      if (roommateDate) params.move_in = roommateDate;
      const res = await api.get('/housing/roommates', { params });
      setRoommateResults(res.data.data || []);
    } catch (err) {
      console.error(err);
      setRoommateResults([]);
    } finally {
      setRoommateLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Student Housing 🏡</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Verified rooms and apartments near universities in Kigali, Huye, and across Rwanda.
          </p>
        </div>
        <button
          onClick={() => requirePremium(() => navigate('/housing/add'))}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Housing Listing</span>
          <Crown className="w-3.5 h-3.5 text-amber-300" />
        </button>
      </div>

      {/* Category Tabs (All / For Rent / For Sale / My Listings) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { key: 'all', label: 'All Listings', icon: Building },
          { key: 'For Rent', label: 'For Rent', icon: Building },
          { key: 'For Sale', label: 'For Sale', icon: Tag },
          ...(user ? [{ key: 'mine', label: 'My Listings', icon: Users }] : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition ${
                active
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <form onSubmit={handleSearchSubmit} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, neighborhood..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          />
        </div>

        <div>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
          >
            <option value="">All Locations (Rwanda)</option>
            <option value="Kigali">Kigali (Gisozi, Kicukiro, Remera, Nyarugenge)</option>
            <option value="Huye">Huye (Near UR Main Campus)</option>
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
          </select>
        </div>

        <button
          type="submit"
          className="px-4 py-2 bg-slate-900 dark:bg-slate-700 hover:bg-black text-white text-xs font-semibold rounded-xl transition flex items-center justify-center gap-2"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Apply Filters</span>
        </button>
      </form>

      {/* Roommate Finder */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">Roommate Finder</h3>
              <p className="text-[11px] text-slate-400">Find a compatible roommate near your university</p>
            </div>
          </div>
          {/* Opt in to the roommate list */}
          <label className="flex items-start gap-3 p-3 mb-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 cursor-pointer">
            <input
              type="checkbox"
              checked={lookingForRoommate}
              onChange={handleToggleRoommate}
              className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
            />
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-white">I'm looking for a roommate</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                {user
                  ? `Adds you to the list with your university (${user.university || 'not set'}) and contact details.`
                  : 'Sign in to appear in the roommate list.'}
              </div>
            </div>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">University</label>
              <input
                list="roommate-universities"
                value={roommateUni}
                onChange={(e) => setRoommateUni(e.target.value)}
                placeholder="e.g. ULK, University of Rwanda"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
              />
              <datalist id="roommate-universities">
                <option value="ULK" />
                <option value="University of Rwanda" />
                <option value="AUCA" />
                <option value="Kepler" />
                <option value="ALU" />
                <option value="Mount Kenya University" />
                <option value="INES Ruhengeri" />
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Location</label>
              <input
                list="roommate-cities"
                value={roommateLoc}
                onChange={(e) => setRoommateLoc(e.target.value)}
                placeholder="e.g. Kigali, Huye"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
              />
              <datalist id="roommate-cities">
                <option value="Kigali" />
                <option value="Huye" />
                <option value="Musanze" />
                <option value="Rubavu" />
                <option value="Rwamagana" />
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Budget (RWF/month)</label>
              <select
                value={roommateBudget}
                onChange={(e) => setRoommateBudget(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
              >
                <option value="">Select budget range</option>
                <option value="0-50000">Under 50,000</option>
                <option value="50000-100000">50,000 - 100,000</option>
                <option value="100000-200000">100,000 - 200,000</option>
                <option value="200000+">200,000+</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Move-in Date</label>
              <input
                type="date"
                value={roommateDate}
                onChange={(e) => setRoommateDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
              />
            </div>
          </div>

          <button
            onClick={handleFindRoommates}
            disabled={roommateLoading}
            className="mt-4 w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-colors shadow-sm shadow-blue-500/20 flex items-center justify-center gap-2"
          >
            {roommateLoading ? (<><Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching...</>) : 'Find Roommate →'}
          </button>

          {user && (user.university || user.city) && (
            <p className="text-[10px] text-slate-400 mt-2">
              Prefilled from your profile: {[user.university, user.city].filter(Boolean).join(' • ')}
            </p>
          )}

          {/* Results */}
          {roommateSearched && (
            <div className="mt-4 border-t border-slate-100 dark:border-slate-700/60 pt-4">
              {roommateLoading ? (
                <div className="space-y-2">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-700/40 animate-pulse" />
                  ))}
                </div>
              ) : roommateResults.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-4">
                  No students are looking for a roommate with those filters yet. Try clearing the university or location.
                </p>
              ) : (
                <>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
                    {roommateResults.length} student{roommateResults.length === 1 ? '' : 's'} looking for a roommate
                  </p>
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {roommateResults.map((p) => (
                      <div key={p.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {(p.name || '?').split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-slate-800 dark:text-white truncate">{p.name}</span>
                              {p.verification && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 font-bold uppercase">
                                  {p.verification}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="inline-flex items-center gap-1">
                                <GraduationCap className="w-3 h-3" />{p.university || 'University not set'}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" />{p.city || 'Location not set'}
                              </span>
                              {(p.program || p.year) && <span>{[p.program, p.year].filter(Boolean).join(' • ')}</span>}
                            </div>
                            {p.note && <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">{p.note}</p>}
                            {(p.budget || p.move_in) && (
                              <div className="text-[10px] text-slate-400 mt-1">
                                {p.budget ? `Budget: ${p.budget} RWF` : ''}
                                {p.budget && p.move_in ? ' • ' : ''}
                                {p.move_in ? `Move-in: ${formatDate(p.move_in)}` : ''}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-2">
                              {p.phone && (
                                <a
                                  href={`tel:${p.phone}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                                >
                                  <Phone className="w-3 h-3" /> {p.phone}
                                </a>
                              )}
                              {p.phone && (
                                <a
                                  href={`https://wa.me/${String(p.phone).replace(/\D/g, '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900/50"
                                >
                                  <MessageCircle className="w-3 h-3" /> WhatsApp
                                </a>
                              )}
                              {p.email && (
                                <a
                                  href={`mailto:${p.email}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                                >
                                  <Mail className="w-3 h-3" /> Email
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

      {/* Grid of Houses */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-2xl h-80 animate-pulse border border-slate-100 dark:border-slate-700" />
          ))}
        </div>
      ) : houses.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-lg mx-auto">
          <Building className="w-16 h-16 text-slate-300 mx-auto mb-3" />
          {(search || location || minPrice || maxPrice || rooms) ? (
            <>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">No houses match your search</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Try adjusting your price range or clearing search criteria.
              </p>
              <button
                onClick={() => {
                  setSearch('');
                  setLocation('');
                  setMinPrice('');
                  setMaxPrice('');
                  setRooms('');
                  setSearchParams({});
                  fetchHouses('');
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold"
              >
                Clear Filters
              </button>
            </>
          ) : (
            <>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">No rooms listed yet</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Be the first to list a student room or apartment near campus.
              </p>
              <button
                onClick={() => requirePremium(() => navigate('/housing/add'))}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>List a room</span>
              </button>
            </>
          )}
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

            let images = [];
            try {
              images = typeof house.images === 'string' ? JSON.parse(house.images) : (house.images || []);
              if (!Array.isArray(images)) images = [];
            } catch (e) {
              images = [];
            }

            let videos = [];
            try {
              videos = typeof house.videos === 'string' ? JSON.parse(house.videos) : (house.videos || []);
              if (!Array.isArray(videos)) videos = [];
            } catch (e) {
              videos = [];
            }
            const hasVideo = videos.length > 0 || Boolean(house.video_url);

            return (
              <div
                key={house.id}
                className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col group"
              >
                {/* Image Banner */}
                <div className="relative h-48 bg-gradient-to-tr from-slate-900 to-slate-700 flex items-center justify-center overflow-hidden">
                  {images.length > 0 ? (
                    <img
                      src={images[0]}
                      alt={house.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <Building className="w-16 h-16 text-slate-500 stroke-[1.2]" />
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                    <span className="px-3 py-1 bg-blue-600 text-white text-[11px] font-bold rounded-lg uppercase tracking-wider shadow">
                      {house.type || 'For Rent'}
                    </span>
                    {activeTab === 'mine' && (
                      <span className={`px-2.5 py-1 text-[10px] font-bold rounded-lg uppercase shadow ${
                        house.status === 'pending'
                          ? 'bg-amber-500 text-white'
                          : house.status === 'rejected'
                            ? 'bg-rose-600 text-white'
                            : house.status === 'rented'
                              ? 'bg-slate-700 text-white'
                              : 'bg-emerald-600 text-white'
                      }`}>
                        {house.status === 'pending' ? 'Pending Review' : (house.status || 'Published')}
                      </span>
                    )}
                    {hasVideo && (
                      <span className="px-2.5 py-1 bg-purple-600/90 backdrop-blur-md text-white text-[11px] font-bold rounded-lg flex items-center gap-1 shadow">
                        <Video className="w-3 h-3" />
                        <span>Video Tour</span>
                      </span>
                    )}
                  </div>
                  <button
                    onClick={(e) => toggleFavorite(e, house.id, 'housing')}
                    className="absolute top-3 right-3 p-2 rounded-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm text-slate-700 dark:text-slate-200 hover:text-red-500 transition-colors shadow-sm"
                  >
                    <Heart className={`w-4 h-4 transition-colors ${favoriteIds.has(house.id) ? 'fill-red-500 text-red-500' : ''}`} />
                  </button>
                  <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/60 backdrop-blur-md rounded-lg text-white font-extrabold text-sm">
                    {Number(house.price).toLocaleString()} RWF <span className="text-[10px] font-normal text-slate-300">/ mo</span>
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

                    {/* Features Tag */}
                    <div className="flex flex-wrap gap-2 mt-4">
                      <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 font-medium">
                        {house.rooms} {house.rooms === 1 ? 'Bedroom' : 'Bedrooms'}
                      </span>
                      <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 font-medium">
                        {house.bathrooms} {house.bathrooms === 1 ? 'Bathroom' : 'Bathrooms'}
                      </span>
                      {amenities?.slice(0, 2).map((a, i) => (
                        <span key={i} className="text-[11px] px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-medium">
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                    <span className="text-xs text-slate-400">By {house.owner_name || 'Landlord'}</span>
                    <div className="flex items-center gap-2">
                      {user?.id === house.user_id && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(house.id); }}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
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
