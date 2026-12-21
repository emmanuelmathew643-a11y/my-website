import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, useToast, useConfirm } from './components/AdminUI';
import { Megaphone, Plus, Trash2, Send, CheckCircle, AlertCircle, Users } from 'lucide-react';

export default function AdminAnnouncements() {
  const toast = useToast();
  const confirm = useConfirm();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Form state
  const [form, setForm] = useState({
    title: '',
    content: '',
    target: 'all', // 'all' | 'students' | 'premium'
    priority: 'normal', // 'normal' | 'high' | 'urgent'
    type: 'general'
  });
  const [saving, setSaving] = useState(false);

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/announcements');
      if (res.data.success) {
        setAnnouncements(res.data.data.announcements);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete announcement', message: 'Are you sure you want to delete this announcement?', tone: 'danger' }))) return;
    try {
      await adminApi.delete(`/announcements/${id}`);
      fetchAnnouncements();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminApi.post('/announcements', form);
      if (res.data.success) {
        toast.success('Announcement broadcasted to students!');
        setForm({
          title: '',
          content: '',
          target: 'all',
          priority: 'normal',
          type: 'general'
        });
        setIsCreating(false);
        fetchAnnouncements();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = announcements.filter(a =>
    a.title.toLowerCase().includes(search.toLowerCase()) ||
    a.content.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Announcements & Broadcasts"
          subtitle="Publish platform-wide bulletins, academic alerts, and system notices to students"
        />
        <Button variant="primary" onClick={() => setIsCreating(!isCreating)}>
          {isCreating ? 'View Announcements' : <><Plus className="w-4 h-4 mr-1" /> New Announcement</>}
        </Button>
      </div>

      {isCreating ? (
        <Card>
          <CardHeader title="Broadcast New Announcement" subtitle="Send an alert across the student portal" />
          <form onSubmit={handleCreate} className="p-6 space-y-4 max-w-2xl">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Announcement Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. ULK Housing Fair Registrations Now Open"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Message Body *</label>
              <textarea
                required
                rows={4}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Write the full announcement text visible on the student home feed..."
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Audience Target</label>
                <select
                  value={form.target}
                  onChange={(e) => setForm({ ...form, target: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Students & Users</option>
                  <option value="premium">Premium Members Only</option>
                  <option value="verified">Verified Students Only</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="normal">Normal</option>
                  <option value="high">High Priority</option>
                  <option value="urgent">Urgent Banner</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="general">General Notice</option>
                  <option value="academic">Academic & Exams</option>
                  <option value="housing">Housing & Rent</option>
                  <option value="feature">Platform Update</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex gap-3">
              <Button type="submit" variant="primary" disabled={saving}>
                <Send className="w-4 h-4 mr-1.5" />
                {saving ? 'Publishing...' : 'Broadcast Announcement'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setIsCreating(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search announcements by title or content..."
            />
          </div>

          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Announcement',
                render: (r) => (
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                      <Megaphone className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.title}</p>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{r.content}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                          Target: {r.target}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(r.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              },
              {
                header: 'Priority',
                render: (r) => (
                  <Badge color={r.priority === 'urgent' ? 'red' : r.priority === 'high' ? 'amber' : 'blue'}>
                    {r.priority}
                  </Badge>
                )
              },
              {
                header: 'Category',
                render: (r) => (
                  <span className="text-xs font-semibold capitalize text-slate-600 dark:text-slate-300">
                    {r.type}
                  </span>
                )
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color="green">
                    {r.status || 'published'}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete">
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                )
              }
            ]}
            data={filtered}
            emptyText="No announcements published yet. Click 'New Announcement' to broadcast an update."
          />
        </Card>
      )}
    </div>
  );
}
