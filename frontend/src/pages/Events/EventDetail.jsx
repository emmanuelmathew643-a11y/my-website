import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  CheckCircle,
} from 'lucide-react';

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
};

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/events/${id}`);
        if (res.data.success) setEvent(res.data.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleRegister = async () => {
    setRegistering(true);
    setMessage('');
    try {
      const res = await api.post(`/events/${id}/register`);
      setEvent((prev) => ({
        ...prev,
        is_registered: true,
        registered_count: res.data.data.registered_count,
      }));
      setMessage('You are registered! See you there. 🎉');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Failed to register');
    } finally {
      setRegistering(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700 max-w-lg mx-auto">
        <h3 className="text-lg font-bold text-slate-800 dark:text-white">Event not found</h3>
        <button
          onClick={() => navigate('/events')}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold"
        >
          Back to Events
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link to="/events" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-blue-600">
        <ArrowLeft className="w-4 h-4" /> Back to Events
      </Link>

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-700 shadow-sm">
        <span className="inline-block px-2.5 py-1 text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-lg">
          {event.category || 'General'}
        </span>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-3">{event.title}</h1>
        <p className="text-sm text-slate-500 font-medium mt-1">Organized by {event.organizer || 'Student Hub Rwanda'}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <Calendar className="w-4 h-4 text-blue-500" /> {formatDate(event.date)}
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <Clock className="w-4 h-4 text-amber-500" /> {event.time}
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <MapPin className="w-4 h-4 text-rose-500" /> {event.location}
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <Users className="w-4 h-4 text-emerald-500" />
            {event.registered_count || 0}
            {event.capacity ? ` / ${event.capacity}` : ''} attending
          </div>
        </div>

        {event.description && (
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-6 leading-relaxed whitespace-pre-line">
            {event.description}
          </p>
        )}

        {message && (
          <div className="mt-6 px-4 py-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold border border-blue-100 dark:border-blue-900">
            {message}
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-700/60">
          {event.is_registered ? (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-sm font-bold">
              <CheckCircle className="w-4 h-4" /> You're registered
            </div>
          ) : (
            <button
              onClick={handleRegister}
              disabled={registering}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-600/30 transition disabled:opacity-60"
            >
              {registering ? 'Registering...' : 'Register for this Event'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
