import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, useToast, useConfirm } from './components/AdminUI';
import { Calendar, Plus, Users, MapPin, Clock, Trash2, CheckCircle, Ban, X } from 'lucide-react';

export default function AdminEvents() {
  const toast = useToast();
  const confirm = useConfirm();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('events'); // 'events' | 'create' | 'registrations'
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Form state
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Tech & Innovation',
    date: '',
    time: '09:00 AM',
    location: 'Kigali',
    organizer: 'Student Hub Rwanda',
    capacity: 100,
    status: 'published'
  });
  const [saving, setSaving] = useState(false);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/events', { params: { search, status: statusFilter } });
      if (res.data.success) {
        setEvents(res.data.data.events);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [search, statusFilter]);

  const handleStatus = async (id, status) => {
    try {
      await adminApi.put(`/events/${id}/status`, { status });
      fetchEvents();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete event', message: 'Are you sure you want to delete this event?', tone: 'danger' }))) return;
    try {
      await adminApi.delete(`/events/${id}`);
      fetchEvents();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminApi.post('/events', form);
      if (res.data.success) {
        toast.success('Event created and published successfully!');
        setForm({
          title: '',
          description: '',
          category: 'Tech & Innovation',
          date: '',
          time: '09:00 AM',
          location: 'Kigali',
          organizer: 'Student Hub Rwanda',
          capacity: 100,
          status: 'published'
        });
        setActiveTab('events');
        fetchEvents();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Events Management"
          subtitle="Create, publish, and manage university hackathons, job fairs, and campus workshops"
        />
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'events' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('events')}
          >
            All Events ({events.length})
          </Button>
          <Button
            variant={activeTab === 'create' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('create')}
          >
            <Plus className="w-4 h-4 mr-1" /> Create Event
          </Button>
        </div>
      </div>

      {/* Tab 1: All Events */}
      {activeTab === 'events' && (
        <Card>
          <div className="p-4 flex flex-col sm:flex-row gap-3 border-b border-slate-200 dark:border-slate-800">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search by event title, organizer, or location..."
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Event',
                render: (r) => (
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.title}</p>
                      <p className="text-xs text-slate-500 line-clamp-1">{r.description}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {r.category}
                      </span>
                    </div>
                  </div>
                )
              },
              {
                header: 'Date & Location',
                render: (r) => (
                  <div className="text-xs space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.date} at {r.time}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.location}</span>
                    </div>
                  </div>
                )
              },
              {
                header: 'Registrations',
                render: (r) => (
                  <div className="text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-white">
                      <Users className="w-3.5 h-3.5 text-blue-600" />
                      <span>{r.registered_count || (r.registrations?.length || 0)} / {r.capacity}</span>
                    </div>
                    <button
                      onClick={() => setSelectedEvent(r)}
                      className="text-[11px] text-blue-600 hover:underline mt-0.5"
                    >
                      View attendee list ({r.registrations?.length || 0})
                    </button>
                  </div>
                )
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={r.status === 'published' ? 'green' : r.status === 'draft' ? 'amber' : 'red'}>
                    {r.status}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex items-center gap-1">
                    {r.status !== 'published' ? (
                      <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'published')} title="Publish">
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'cancelled')} title="Cancel Event">
                        <Ban className="w-4 h-4 text-amber-500" />
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete Event">
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                )
              }
            ]}
            data={events}
            emptyText="No events found. Click 'Create Event' to add a hackathon, seminar, or campus fair."
          />
        </Card>
      )}

      {/* Tab 2: Create Event Form */}
      {activeTab === 'create' && (
        <Card>
          <CardHeader title="Create & Publish Campus Event" subtitle="Enter event details to publish directly to student community" />
          <form onSubmit={handleCreate} className="p-6 space-y-4 max-w-2xl">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Event Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. ULK Tech Summit & Career Fair 2026"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Description *</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe agenda, student requirements, prizes, and venue directions..."
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Tech & Innovation">Tech & Innovation</option>
                  <option value="Career & Networking">Career & Networking</option>
                  <option value="Academic & Research">Academic & Research</option>
                  <option value="Sports & Recreation">Sports & Recreation</option>
                  <option value="Cultural & Social">Cultural & Social</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Organizer</label>
                <input
                  type="text"
                  value={form.organizer}
                  onChange={(e) => setForm({ ...form, organizer: e.target.value })}
                  placeholder="Student Hub Rwanda"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Time</label>
                <input
                  type="text"
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                  placeholder="09:00 AM"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Capacity</label>
                <input
                  type="number"
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  placeholder="150"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Location & Venue *</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. ULK Main Auditorium / Norrsken Kigali"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Publishing...' : 'Publish Event'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setActiveTab('events')}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Registrations Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Attendee Registrations</h3>
                <p className="text-xs text-slate-500">{selectedEvent.title}</p>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {selectedEvent.registrations && selectedEvent.registrations.length > 0 ? (
                selectedEvent.registrations.map((reg, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{reg.name}</p>
                      <p className="text-slate-500">{reg.email} • {reg.university || 'Student'}</p>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {new Date(reg.registered_at).toLocaleDateString()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-center py-6 text-xs text-slate-400">No student registrations recorded yet.</p>
              )}
            </div>

            <Button variant="secondary" className="w-full" onClick={() => setSelectedEvent(null)}>
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
