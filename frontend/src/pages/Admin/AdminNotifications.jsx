import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, Badge, Button, Modal, useToast, useConfirm } from './components/AdminUI';
import { Bell, Check, CheckCheck, Trash2, Plus, Info, AlertCircle, CheckCircle, XCircle } from 'lucide-react';

export default function AdminNotifications() {
  const toast = useToast();
  const confirm = useConfirm();
  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', type: 'info', target: 'all' });

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/notifications');
      if (res.data.success) {
        setNotifs(res.data.data.notifications);
        setUnread(res.data.data.unread);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const markRead = async (id) => {
    try { await adminApi.put(`/notifications/${id}/read`); fetchData(); }
    catch (err) { console.error(err); }
  };

  const markAllRead = async () => {
    try { await adminApi.put('/notifications/read-all'); fetchData(); }
    catch (err) { console.error(err); }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete notification', message: 'Delete this notification?', tone: 'danger' }))) return;
    try { await adminApi.delete(`/notifications/${id}`); fetchData(); }
    catch (err) { console.error(err); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminApi.post('/notifications', form);
      setShowCreate(false);
      setForm({ title: '', message: '', type: 'info', target: 'all' });
      toast.success('Notification posted and broadcast to students!');
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const typeIcon = (type) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-4 h-4 text-emerald-500" />;
      case 'warning': return <AlertCircle className="w-4 h-4 text-amber-500" />;
      case 'error': return <XCircle className="w-4 h-4 text-red-500" />;
      default: return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const typeBadge = (type) => {
    const map = { success: 'green', warning: 'amber', error: 'red', info: 'blue' };
    return <Badge color={map[type] || 'slate'}>{type}</Badge>;
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread notification${unread !== 1 ? 's' : ''}`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={markAllRead}><span className="flex items-center gap-1"><CheckCheck className="w-3.5 h-3.5" /> Mark all read</span></Button>
            <Button onClick={() => setShowCreate(true)}><span className="flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> New</span></Button>
          </div>
        }
      />

      <Card>
        <CardHeader title="All Notifications" />
        {loading ? (
          <div className="flex justify-center py-16"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>
        ) : notifs.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-16">No notifications</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifs.map((n) => (
              <div key={n.id} className={`p-4 flex items-start gap-3 ${!n.read ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''}`}>
                <div className="mt-0.5">{typeIcon(n.type)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm font-bold ${!n.read ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>{n.title}</p>
                    {!n.read && <span className="w-2 h-2 bg-blue-500 rounded-full" />}
                    {typeBadge(n.type)}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{n.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
                <div className="flex gap-1">
                  {!n.read && (
                    <Button variant="ghost" size="sm" onClick={() => markRead(n.id)} title="Mark as read"><Check className="w-3.5 h-3.5 text-emerald-500" /></Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(n.id)} title="Delete"><Trash2 className="w-3.5 h-3.5 text-red-500" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create Notification">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Title</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Campus Event or System Update" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Message</label>
            <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={3} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="Type notification details here..." required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500">
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="error">Error</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Target</label>
              <select value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500">
                <option value="all">All Users</option>
                <option value="premium">Premium Users</option>
                <option value="free">Free Users</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1">Send Notification</Button>
            <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
