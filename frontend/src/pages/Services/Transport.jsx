import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import {
  ArrowLeft,
  ArrowUpDown,
  Bus as BusIcon,
  MapPin,
  Navigation,
  Clock,
  Wallet,
  Bike,
  Car,
  Footprints,
  LocateFixed,
  Locate,
  Loader2,
  AlertCircle,
  Navigation2,
  Crown,
  Lock,
  Sparkles,
  ShieldCheck,
  ExternalLink,
  CreditCard,
  Info,
  X
} from 'lucide-react';
import { usePremium } from '../../hooks/usePremium';

const MODE_VISUALS = {
  walk: {
    icon: Footprints,
    color: 'text-slate-700 dark:text-slate-200',
    bg: 'bg-slate-100 dark:bg-slate-700/60',
    border: 'border-slate-200 dark:border-slate-700',
  },
  igare: {
    icon: Bike,
    color: 'text-lime-600',
    bg: 'bg-lime-50 dark:bg-lime-900/30',
    border: 'border-lime-200 dark:border-lime-800',
  },
  bus: {
    icon: BusIcon,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 dark:bg-emerald-900/30',
    border: 'border-emerald-200 dark:border-emerald-800',
  },
  intercity_bus: {
    icon: BusIcon,
    color: 'text-teal-600',
    bg: 'bg-teal-50 dark:bg-teal-900/30',
    border: 'border-teal-200 dark:border-teal-800',
  },
  moto: {
    icon: Bike,
    color: 'text-orange-600',
    bg: 'bg-orange-50 dark:bg-orange-900/30',
    border: 'border-orange-200 dark:border-orange-800',
  },
  yango: {
    icon: Car,
    color: 'text-rose-600',
    bg: 'bg-rose-50 dark:bg-rose-900/30',
    border: 'border-rose-200 dark:border-rose-800',
  },
  taxi_cab: {
    icon: Car,
    color: 'text-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-900/30',
    border: 'border-blue-200 dark:border-blue-800',
  },
  move_vw: {
    icon: Car,
    color: 'text-purple-600',
    bg: 'bg-purple-50 dark:bg-purple-900/30',
    border: 'border-purple-200 dark:border-purple-800',
  },
};

const REAL_RWANDA_METHODS_OVERVIEW = [
  {
    id: 'bus',
    name: 'Public City Bus (Tap&Go)',
    description: 'KBS, Royal Express & Jali Transport along city routes. Tap&Go smartcard only (59.28 RWF/km, min 250 RWF).',
  },
  {
    id: 'moto',
    name: 'Moto-Taxi (Yego Moto / Street)',
    description: 'Fastest door-to-door in Kigali traffic. RURA regulated: 400 RWF first 2 km + 117 RWF/km. Helmet required.',
  },
  {
    id: 'yango',
    name: 'Yango (Ride-Hailing App)',
    description: 'App-based private car rides in Kigali with upfront estimated fare and pin pickup.',
  },
  {
    id: 'taxi_cab',
    name: 'Metered Taxi Cab (Yego Cab)',
    description: 'RURA-metered taxis (1,500 RWF first km + 700 RWF/km) for luggage, groups, or rain.',
  },
  {
    id: 'move_vw',
    name: 'Move Rwanda (Volkswagen Ride)',
    description: 'Air-conditioned locally assembled VW fleet via the Move app, popular for airport transfers.',
  },
  {
    id: 'intercity_bus',
    name: 'Intercity Express Coach',
    description: 'Volcano, Horizon, Ritco & Virunga from Nyabugogo to Huye, Musanze, Rubavu, and Rwamagana (41.58 RWF/km).',
  },
];

function PlaceAutocompleteInput({
  label,
  value,
  onChangeText,
  selectedPlace,
  onSelectPlace,
  placeholder,
  icon: Icon,
  iconColor,
  places,
  rightAction,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const wrapperRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleInput = (text) => {
    onChangeText(text);
    onSelectPlace(null);
    setOpen(true);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = text.trim();
    if (!trimmed) {
      setSuggestions(places.slice(0, 8).map((p) => ({
        ...p,
        subtitle: `${p.category} • ${p.district}`,
      })));
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await api.get('/services/transport/geocode', { params: { q: trimmed } });
        if (res.data?.success) {
          setSuggestions(res.data.data || []);
        }
      } catch {
        // Fallback to filtering local verified places
        const q = trimmed.toLowerCase();
        setSuggestions(
          places
            .filter((p) => `${p.name} ${p.short} ${p.district}`.toLowerCase().includes(q))
            .slice(0, 8)
            .map((p) => ({ ...p, subtitle: `${p.category} • ${p.district}` }))
        );
      } finally {
        setSearching(false);
      }
    }, 280);
  };

  const handleFocus = () => {
    setOpen(true);
    if (!value.trim() && suggestions.length === 0) {
      setSuggestions(
        places.slice(0, 8).map((p) => ({ ...p, subtitle: `${p.category} • ${p.district}` }))
      );
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-2">
        {label}
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Icon className={`w-4 h-4 ${iconColor} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
          <input
            type="text"
            value={value}
            onFocus={handleFocus}
            onChange={(e) => handleInput(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-10 pr-8 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-teal-500 focus:outline-none"
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                onChangeText('');
                onSelectPlace(null);
                setSuggestions(places.slice(0, 8).map((p) => ({ ...p, subtitle: `${p.category} • ${p.district}` })));
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              title="Clear"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {rightAction}
      </div>

      {selectedPlace && (
        <p className="mt-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
          Pinned: {selectedPlace.name} ({Number(selectedPlace.lat).toFixed(4)}, {Number(selectedPlace.lng).toFixed(4)})
        </p>
      )}

      {open && (suggestions.length > 0 || searching) && (
        <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60">
          {searching && (
            <div className="px-3.5 py-2.5 text-[11px] text-slate-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
              <span>Searching Rwanda locations…</span>
            </div>
          )}
          {suggestions.map((item) => (
            <button
              key={item.id || `${item.lat}-${item.lng}-${item.name}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChangeText(item.name);
                onSelectPlace({ name: item.name, lat: item.lat, lng: item.lng });
                setOpen(false);
              }}
              className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors flex items-start gap-2.5"
            >
              <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 dark:text-white truncate">{item.name}</p>
                <p className="text-[10px] text-slate-400 truncate">{item.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Transport() {
  const navigate = useNavigate();
  const { isPremium, openPremium, PremiumModal } = usePremium();
  const [places, setPlaces] = useState([]);
  const [originText, setOriginText] = useState('');
  const [originCoords, setOriginCoords] = useState(null);
  const [destText, setDestText] = useState('');
  const [destCoords, setDestCoords] = useState(null);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState('');
  const [estimate, setEstimate] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/services/transport/places')
      .then((res) => {
        if (active && res.data?.success) setPlaces(res.data.data || []);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleDetectLocation = () => {
    setLoadingLocation(true);
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. You can type your street or neighborhood instead.');
      setLoadingLocation(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        let label = `Current location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
        try {
          const res = await api.get('/services/transport/reverse', {
            params: { lat: latitude, lng: longitude },
          });
          if (res.data?.success && res.data.data?.name) {
            label = res.data.data.name;
          }
        } catch {
          // Keep coordinate label if reverse geocode fails
        }
        setOriginCoords({ name: label, lat: latitude, lng: longitude });
        setOriginText(label);
        setLoadingLocation(false);
      },
      () => {
        setError('Could not access GPS. Type your pickup neighborhood or landmark in Rwanda below.');
        setLoadingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const resolveTypedPlace = async (text) => {
    const q = text.trim();
    if (!q) return null;
    const res = await api.get('/services/transport/geocode', { params: { q } });
    const first = res.data?.data?.[0];
    return first ? { name: first.name, lat: first.lat, lng: first.lng } : null;
  };

  const handleSwap = () => {
    setOriginText(destText);
    setDestText(originText);
    setOriginCoords(destCoords);
    setDestCoords(originCoords);
    setEstimate(null);
  };

  const handleCalculate = async (e) => {
    if (e) e.preventDefault();
    setError('');

    if (!originText.trim() && !originCoords) {
      setError('Please enter your starting location or click "Detect My Location".');
      return;
    }
    if (!destText.trim() && !destCoords) {
      setError('Please enter your destination in Rwanda.');
      return;
    }

    setCalculating(true);
    try {
      let from = originCoords;
      if (!from) {
        from = await resolveTypedPlace(originText);
        if (!from) {
          setError(`Could not find "${originText}" in Rwanda. Try adding the neighborhood, campus, or district name.`);
          setCalculating(false);
          return;
        }
        setOriginCoords(from);
        setOriginText(from.name);
      }

      let to = destCoords;
      if (!to) {
        to = await resolveTypedPlace(destText);
        if (!to) {
          setError(`Could not find "${destText}" in Rwanda. Try adding the neighborhood, campus, or district name.`);
          setCalculating(false);
          return;
        }
        setDestCoords(to);
        setDestText(to.name);
      }

      const res = await api.post('/services/transport/estimate', { from, to });
      if (res.data?.success) {
        setEstimate({
          ...res.data.data,
          fromName: from.name,
          toName: to.name,
          from,
          to,
        });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not calculate route and fares. Please try again.');
    } finally {
      setCalculating(false);
    }
  };

  const quickHubs = places.filter((p) =>
    ['ulk-gisozi', 'ur-nyarugenge', 'ur-gikondo', 'auca-masoro', 'nyabugogo-terminal', 'kimironko-park', 'remera-giporoso', 'kigali-airport', 'huye-town', 'musanze-town'].includes(p.id)
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/services')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Services</span>
      </button>

      {/* Header */}
      <div className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-black/10 rounded-2xl">
            <BusIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Transport in Rwanda</h1>
            <p className="text-xs text-teal-50 font-medium mt-0.5">
              Type any pickup &amp; destination in Rwanda or detect your GPS location for real road distances and RURA-regulated fares.
            </p>
          </div>
        </div>
      </div>

      {isPremium ? (
        <>
          {/* Location & Destination Form */}
          <form onSubmit={handleCalculate} className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
            {/* Origin */}
            <PlaceAutocompleteInput
              label="Pickup / Current Location"
              value={originText}
              onChangeText={setOriginText}
              selectedPlace={originCoords}
              onSelectPlace={setOriginCoords}
              placeholder="Type street, neighborhood, campus (e.g. Gisozi, ULK, Remera)…"
              icon={Locate}
              iconColor="text-teal-600"
              places={places}
              rightAction={
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={loadingLocation}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm shadow-blue-500/20 shrink-0"
                >
                  {loadingLocation ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Detecting…</span>
                    </>
                  ) : (
                    <>
                      <LocateFixed className="w-4 h-4" />
                      <span>Detect My Location</span>
                    </>
                  )}
                </button>
              }
            />

            {/* Swap button */}
            <div className="flex justify-center -my-1">
              <button
                type="button"
                onClick={handleSwap}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-700 hover:bg-teal-50 dark:hover:bg-teal-900/40 text-slate-600 dark:text-slate-300 hover:text-teal-600 transition"
                title="Swap pickup and destination"
              >
                <ArrowUpDown className="w-4 h-4" />
              </button>
            </div>

            {/* Destination */}
            <PlaceAutocompleteInput
              label="Destination"
              value={destText}
              onChangeText={setDestText}
              selectedPlace={destCoords}
              onSelectPlace={setDestCoords}
              placeholder="Type any destination in Rwanda (e.g. Nyabugogo, Kimironko, Kigali Airport, Huye)…"
              icon={MapPin}
              iconColor="text-rose-500"
              places={places}
            />

            {/* Quick destination shortcuts */}
            {quickHubs.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-slate-400 mb-1.5">Quick-pick campus &amp; transit destinations:</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickHubs.map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => {
                        setDestText(hub.name);
                        setDestCoords({ name: hub.name, lat: hub.lat, lng: hub.lng });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                        destCoords?.name === hub.name
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                      }`}
                    >
                      {hub.short}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={calculating}
              className="w-full py-3 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white rounded-xl text-sm font-bold transition-colors shadow-md shadow-teal-500/20 flex items-center justify-center gap-2"
            >
              {calculating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation2 className="w-4 h-4" />}
              <span>{calculating ? 'Calculating road route & RURA fares…' : 'Show Transport Options'}</span>
            </button>
          </form>

          {/* Results */}
          {estimate && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-teal-600 shrink-0" />
                    <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                      {estimate.fromName} → {estimate.toName}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Road distance: <strong className="text-slate-800 dark:text-white">{estimate.distanceKm} km</strong>
                    {' '}• Base drive: <strong className="text-slate-800 dark:text-white">~{estimate.drivingMin} min</strong>
                    {' '}•{' '}
                    <span className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                      {estimate.routingSource === 'osrm' ? 'Live road routing (OSRM)' : 'Estimated road distance'}
                    </span>
                  </p>
                </div>

                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${estimate.from.lat},${estimate.from.lng}&destination=${estimate.to.lat},${estimate.to.lng}&travelmode=driving`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-xs font-bold text-slate-800 dark:text-white shrink-0 transition"
                >
                  <MapPin className="w-3.5 h-3.5 text-teal-600" />
                  <span>View Route on Map</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {estimate.options.map((opt) => {
                  const visual = MODE_VISUALS[opt.id] || MODE_VISUALS.taxi_cab;
                  const Icon = visual.icon;
                  return (
                    <div
                      key={opt.id}
                      className={`bg-white dark:bg-slate-800 rounded-2xl p-5 border ${visual.border} shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <div className={`p-2.5 rounded-xl ${visual.bg} ${visual.color}`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          {opt.tag && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                              {opt.tag}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-slate-800 dark:text-white">{opt.name}</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {opt.description}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            <Wallet className="w-3.5 h-3.5" /> Recommended Fare
                          </span>
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {opt.fareDisplay}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            <Clock className="w-3.5 h-3.5" /> Est. Time
                          </span>
                          <span className="font-bold text-slate-800 dark:text-white">
                            ~{opt.timeMin} min
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            <Navigation className="w-3.5 h-3.5" /> Arrival
                          </span>
                          <span className="font-bold text-teal-600">
                            {new Date(Date.now() + opt.timeMin * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 pt-1">
                          <CreditCard className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
                          <span>{opt.payment}</span>
                        </div>
                        {opt.tariffNote && (
                          <div className="flex items-start gap-1.5 text-[10px] text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/30 rounded-lg p-2 mt-1">
                            <Info className="w-3 h-3 shrink-0 mt-0.5" />
                            <span>{opt.tariffNote}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tips */}
              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-5 border border-amber-200 dark:border-amber-800">
                <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 mb-2 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" /> Real-life Rwanda transit tips
                </h4>
                <ul className="text-[11px] text-amber-700 dark:text-amber-300/80 space-y-1.5 list-disc pl-4">
                  <li>City buses (KBS, Royal Express, Jali) require a <strong>Tap&amp;Go smartcard</strong> — cash is not accepted on board. Top up at bus parks or via MTN MoMo.</li>
                  <li>Moto-taxis follow the RURA meter (400 RWF for the first 2 km, then 117 RWF/km). Insist on a helmet and use Yego Moto or confirm the fare before riding.</li>
                  <li>For cross-country trips (Huye, Musanze, Rubavu, Rwamagana), board Volcano, Horizon, Ritco, or Virunga Express coaches at Nyabugogo Bus Terminal.</li>
                  <li>Use <strong>Yango</strong>, <strong>Yego Cab</strong>, or <strong>Move Rwanda</strong> apps when carrying luggage, traveling at night, or heading to Kigali International Airport.</li>
                </ul>
              </div>
            </div>
          )}

          {/* Transport Methods Overview (shown when no results yet) */}
          {!estimate && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-4">Real Transport Options Across Rwanda</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {REAL_RWANDA_METHODS_OVERVIEW.map((m) => {
                  const visual = MODE_VISUALS[m.id] || MODE_VISUALS.bus;
                  const Icon = visual.icon;
                  return (
                    <div key={m.id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60">
                      <div className={`p-2 rounded-lg ${visual.bg} ${visual.color} shrink-0`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-white">{m.name}</h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{m.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 sm:p-12 border border-amber-200 dark:border-amber-800 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
            <Lock className="w-7 h-7 text-white" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
              <Crown className="w-3.5 h-3.5" /> Premium Service
            </span>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Transport &amp; Travel is a Premium feature
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Unlock real road distances, location search across Rwanda, and RURA-accurate fare estimates for Tap&amp;Go buses, moto-taxis, Yego Cab, Yango, Move VW, and intercity coaches.
            </p>
          </div>
          <ul className="max-w-sm mx-auto text-left space-y-2">
            {[
              'Type any street, campus, or district in Rwanda',
              'Real road distances & travel times (OSRM)',
              'Official RURA fares for bus, moto, cab, Yango & Move VW',
            ].map((f) => (
              <li key={f} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <button
            onClick={openPremium}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-amber-500/30"
          >
            <Sparkles className="w-4 h-4" />
            Unlock with Premium
          </button>
        </div>
      )}

      {PremiumModal}
    </div>
  );
}
