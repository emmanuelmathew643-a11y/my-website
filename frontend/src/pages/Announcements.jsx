import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import { Megaphone, Calendar, ArrowLeft, Bell } from 'lucide-react';

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const priorityStyles = {
  urgent: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  important: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  normal: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
};

export default function Announcements() {
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get('id');
  const [announcements, setAnnouncements] = useState([]);
  const [banner, setBanner] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await api.get('/settings/public');
        const data = res.data?.data;
        if (active && data) {
          setAnnouncements(data.announcements || []);
          if (data.showAnnouncement && data.announcement) {
            setBanner(data.announcement);
          }
        }
      } catch (err) {
        console.error('Failed to load announcements', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-blue-600" />
            <span>Platform Announcements</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official updates, campus alerts, and notices from Student Hub Rwanda.
          </p>
        </div>
      </div>

      {banner && (
        <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-4 flex items-start gap-3">
          <Bell className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">Notice</p>
            <p className="text-sm text-slate-800 dark:text-slate-100 mt-0.5">{banner}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-800 animate-pulse border border-slate-100 dark:border-slate-700" />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-700">
          <Megaphone className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-800 dark:text-white">No announcements right now</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Check back later for campus updates and platform notices.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => {
            const isHighlighted = focusId && String(a.id) === String(focusId);
            const badgeClass = priorityStyles[a.priority] || priorityStyles.normal;
            return (
              <article
                key={a.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl p-5 sm:p-6 border shadow-sm transition-all ${
                  isHighlighted
                    ? 'border-blue-500 ring-2 ring-blue-500/20'
                    : 'border-slate-100 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${badgeClass}`}>
                      {a.type || a.priority || 'Update'}
                    </span>
                    {a.target && a.target !== 'all' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 capitalize">
                        {a.target}
                      </span>
                    )}
                  </div>
                  {(a.published_at || a.created_at) && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="w-3 h-3" />
                      {formatDate(a.published_at || a.created_at)}
                    </span>
                  )}
                </div>

                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {a.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed whitespace-pre-line">
                  {a.content}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
