import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { useAdmin } from '../../context/AdminAuthContext';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, Modal, useToast, useConfirm } from './components/AdminUI';
import { UserPlus, Trash2, Key } from 'lucide-react';

export default function AdminSecurity() {
  const { adminUser } = useAdmin();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'moderator' });
  const [pwTarget, setPwTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const toast = useToast();
  const confirm = useConfirm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/admins');
      if (res.data.success) setAdmins(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleRoleChange = async (id, role) => {
    try {
      await adminApi.put(`/admins/${id}/role`, { role });
      fetchData();
      toast.success('Role updated.');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete admin', message: 'Delete this admin?', tone: 'danger' }))) return;
    try {
      await adminApi.delete(`/admins/${id}`);
      fetchData();
      toast.success('Admin deleted.');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminApi.post('/admins', form);
      setShowCreate(false);
      setForm({ name: '', email: '', password: '', role: 'moderator' });
      fetchData();
      toast.success('Administrator account created.');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    try {
      await adminApi.put(`/admins/${pwTarget.id}/password`, { password: newPassword });
      setPwTarget(null);
      setNewPassword('');
      setConfirmPassword('');
      toast.success(`Password updated for ${pwTarget.email}.`);
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    }
  };

  const roleBadge = (role) => {
    const map = { super_admin: 'red', admin: 'purple', moderator: 'blue' };
    return <Badge color={map[role] || 'slate'}>{role}</Badge>;
  };

  return (
    <div>
      <PageHeader
        title="Security & Permissions"
        subtitle="Manage admin accounts, roles, and passwords"
        action={
          <Button onClick={() => setShowCreate(true)}>
            <span className="flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5" /> Add Admin</span>
          </Button>
        }
      />

      <Card>
        <CardHeader title="Admin Accounts" subtitle={`${admins.length} administrator(s)`} />
        <DataTable
          loading={loading}
          columns={[
            {
              header: 'Admin',
              render: (r) => (
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center text-white text-xs font-bold">
                    {(r.name || '?').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{r.name}</p>
                    <p className="text-[10px] text-slate-500">{r.email}</p>
                  </div>
                </div>
              ),
            },
            { header: 'Role', render: (r) => roleBadge(r.role) },
            { header: 'Last Login', render: (r) => (r.last_login ? new Date(r.last_login).toLocaleString() : 'Never') },
            {
              header: 'Actions',
              render: (r) => {
                const canChangePw = adminUser?.role === 'super_admin' || adminUser?.id === r.id;
                return (
                  <div className="flex gap-1.5 items-center">
                    <select
                      value={r.role}
                      onChange={(e) => handleRoleChange(r.id, e.target.value)}
                      className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={r.role === 'super_admin'}
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="admin">Admin</option>
                      <option value="moderator">Moderator</option>
                    </select>
                    {canChangePw && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setPwTarget(r);
                          setNewPassword('');
                          setConfirmPassword('');
                        }}
                        title="Change Password"
                      >
                        <Key className="w-3.5 h-3.5 text-blue-600" />
                      </Button>
                    )}
                    {r.id !== adminUser?.id && (
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete">
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                      </Button>
                    )}
                  </div>
                );
              },
            },
          ]}
          data={admins}
          emptyText="No admins found"
        />
      </Card>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Add New Admin">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="Full Name" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="admin@studenthub.rw" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Password</label>
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="Min. 8 chars (letter + number)" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500">
              <option value="moderator">Moderator</option>
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1">Create Admin</Button>
            <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(pwTarget)} onClose={() => setPwTarget(null)} title={`Change Password (${pwTarget?.email || ''})`}>
        <form onSubmit={handleUpdatePassword} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">New Password</label>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="Min. 8 chars (letter + number)" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Confirm New Password</label>
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="Repeat password" required />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1">Update Password</Button>
            <Button type="button" variant="outline" onClick={() => setPwTarget(null)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
