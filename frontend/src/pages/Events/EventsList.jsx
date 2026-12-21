import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import {
  Calendar,
  MapPin,
  Clock,
  Users,
  Search,
  CheckCircle,
  Ticket,
} from 'lucide-react';

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function EventsList() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [registering, setRegistering] = useState(null);
  const [message, setMessage] = useState('');

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (category && category !== 'All') params.category = category;
      const res = await api.get('/events', { params });
      if (res.data.success) {
        setEvents(res.data.data.events || []);
        setCategories(res.data.data.categories || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [category]);

  const handleRegister = async (id) => {
    setRegistering(id);
    setMessage('');
    try {
      const res = await api.post(`/events/${id}/register`);
      setEvents((prev) =>
        prev.map((e) =>
          e.id === id
            ? { ...e, is_registered: true, registered_count: res.data.data.registered_count }
            : e
        )
      );
      setMessage('You are registered! See you there. 🎉');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Failed to register');
    } finally {
      setRegistering(null);
    }
  };

  const tabs = ['All', ...categories];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Campus Events 🎉</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Hackathons, seminars, career fairs, and student meetups across Rwanda. Register in one tap.
        </p>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setCategory(t)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              category === t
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
          fetchEvents();
        }}
        className="bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex gap-3 max-w-lg"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, location, organizer..."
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

      {message && (
        <div className="px-4 py-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold border border-blue-100 dark:border-blue-900">
          {message}
        </div>
      )}

      {/* Events Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-3xl h-56 animate-pulse border border-slate-100 dark:border-slate-700" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-lg mx-auto">
          <Ticket className="w-16 h-16 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">No events yet</h3>
          <p className="text-xs text-slate-500 mt-1">Check back soon for upcoming campus events.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {events.map((event) => (
            <div
              key={event.id}
              className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <span className="px-2.5 py-1 text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-lg">
                    {event.category || 'General'}
                  </span>
                  {event.is_registered && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                      <CheckCircle className="w-3.5 h-3.5" /> Registered
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-base text-slate-900 dark:text-white mt-3">{event.title}</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">by {event.organizer || 'Student Hub Rwanda'}</p>

                {event.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 line-clamp-2 leading-relaxed">
                    {event.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 mt-4 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-blue-500" />
                    {formatDate(event.date)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    {event.time}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    {event.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-emerald-500" />
                    {event.registered_count || 0}
                    {event.capacity ? `/${event.capacity}` : ''} attending
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-3">
                <Link
                  to={`/events/${event.id}`}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700"
                >
                  View Details →
                </Link>
                <button
                  onClick={() => handleRegister(event.id)}
                  disabled={event.is_registered || registering === event.id}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm ${
                    event.is_registered
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 cursor-default'
                      : 'bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60'
                  }`}
                >
                  {event.is_registered
                    ? 'Registered'
                    : registering === event.id
                    ? 'Registering...'
                    : 'Register'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
