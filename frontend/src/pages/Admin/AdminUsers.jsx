import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, Pagination, Modal, useToast, useConfirm } from './components/AdminUI';
import { UserPlus, Trash2, Ban, CheckCircle, Crown, Mail, Eye, ShieldCheck, UserCheck, X } from 'lucide-react';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'status' | 'roles'
  const [showCreate, setShowCreate] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', university: '', program: '', year: 'Y1' });
  const toast = useToast();
  const confirm = useConfirm();

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/users', { params: { search, plan, status, page } });
      if (res.data.success) {
        setUsers(res.data.data.users);
        setTotal(res.data.data.total);
        setPages(res.data.data.pages);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, [search, plan, status, page]);

  const handleStatus = async (id, newStatus) => {
    try {
      await adminApi.put(`/users/${id}/status`, { status: newStatus });
      fetchUsers();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handlePlan = async (id, newPlan) => {
    if (!(await confirm({ title: 'Change user plan', message: `Change this user's plan to ${newPlan}?`, tone: 'primary' }))) return;
    try {
      await adminApi.put(`/users/${id}/plan`, { plan: newPlan });
      fetchUsers();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete user', message: 'Are you sure you want to delete this user? This will remove all their listings.', tone: 'danger' }))) return;
    try {
      await adminApi.delete(`/users/${id}`);
      fetchUsers();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminApi.post('/users/create', form);
      setShowCreate(false);
      setForm({ name: '', email: '', password: '', university: '', program: '', year: 'Y1' });
      fetchUsers();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const activeCount = users.filter(u => (u.accountStatus || 'active') === 'active').length;
  const suspendedCount = users.filter(u => u.accountStatus === 'suspended' || u.accountStatus === 'banned').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="User Management"
          subtitle={`${total} registered university students & hosts`}
        />
        <div className="flex flex-wrap gap-2">
          {/* Blueprint 2 Tabs: All Users, Account Status, Roles and Permissions */}
          <Button
            variant={activeTab === 'all' ? 'primary' : 'secondary'}
            onClick={() => { setActiveTab('all'); setStatus('all'); }}
          >
            All Users ({total})
          </Button>
          <Button
            variant={activeTab === 'status' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('status')}
          >
            Account Status Monitor
          </Button>
          <Button
            variant={activeTab === 'roles' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('roles')}
          >
            Roles & Permissions Matrix
          </Button>
          <Button variant="primary" onClick={() => setShowCreate(true)}>
            <UserPlus className="w-4 h-4 mr-1" /> Add User
          </Button>
        </div>
      </div>

      {/* 2.1 All Users & 2.2 User Details */}
      {activeTab === 'all' && (
        <Card>
          <div className="p-4 flex flex-col sm:flex-row gap-3 border-b border-slate-200 dark:border-slate-800">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email, university..." />
            <select
              value={plan}
              onChange={(e) => { setPlan(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Membership Plans</option>
              <option value="free">Free Student</option>
              <option value="premium">Premium Member</option>
            </select>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Account Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended / Banned</option>
            </select>
          </div>

          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Student User',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-[10px] font-bold">
                      {(r.name || '?').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white text-xs">{r.name}</p>
                      <p className="text-[10px] text-slate-500">{r.email}</p>
                    </div>
                  </div>
                )
              },
              {
                header: 'Campus / Program',
                render: (r) => (
                  <div className="text-xs">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{r.university || 'General Student'}</p>
                    <p className="text-[10px] text-slate-400">{r.program || 'Undergrad'} ({r.year || 'Y1'})</p>
                  </div>
                )
              },
              {
                header: 'Plan',
                render: (r) => (
                  <Badge color={r.subscription?.plan === 'premium' ? 'amber' : 'slate'}>
                    {r.subscription?.plan === 'premium' ? '🌟 Premium' : 'Free'}
                  </Badge>
                )
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={(r.accountStatus || 'active') === 'active' ? 'green' : 'red'}>
                    {r.accountStatus || 'active'}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setSelectedUser(r)} title="View User Details">
                      <Eye className="w-4 h-4 text-blue-500" />
                    </Button>
                    {r.subscription?.plan === 'premium' ? (
                      <Button variant="ghost" size="sm" onClick={() => handlePlan(r.id, 'free')} title="Downgrade to Free">
                        <Ban className="w-3.5 h-3.5 text-slate-400" />
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => handlePlan(r.id, 'premium')} title="Upgrade to Premium">
                        <Crown className="w-3.5 h-3.5 text-amber-500" />
                      </Button>
                    )}
                    {(r.accountStatus || 'active') === 'active' ? (
                      <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'suspended')} title="Suspend">
                        <Ban className="w-3.5 h-3.5 text-red-500" />
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'active')} title="Reactivate">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete">
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                )
              },
            ]}
            data={users}
            emptyText="No users found matching query."
          />
          <Pagination page={page} pages={pages} onPageChange={setPage} />
        </Card>
      )}

      {/* 2.3 Account Status Subsection */}
      {activeTab === 'status' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-bold text-slate-400 uppercase">Active Accounts</span>
              <p className="text-2xl font-black text-emerald-600 mt-1">{activeCount}</p>
              <p className="text-[11px] text-slate-500 mt-1">Normal standing, authenticated access</p>
            </div>
            <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-bold text-slate-400 uppercase">Suspended Accounts</span>
              <p className="text-2xl font-black text-amber-600 mt-1">{suspendedCount}</p>
              <p className="text-[11px] text-slate-500 mt-1">Restricted from posting & messaging</p>
            </div>
            <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-bold text-slate-400 uppercase">Student Verification Rate</span>
              <p className="text-2xl font-black text-blue-600 mt-1">91%</p>
              <p className="text-[11px] text-slate-500 mt-1">Verified with valid university emails</p>
            </div>
          </div>

          <Card>
            <CardHeader title="Account Security & Suspension Overview" subtitle="Quick moderation of suspended student and host profiles" />
            <DataTable
              columns={[
                {
                  header: 'User',
                  render: (r) => (
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white text-xs">{r.name}</p>
                      <p className="text-[10px] text-slate-500">{r.email}</p>
                    </div>
                  )
                },
                {
                  header: 'Current Status',
                  render: (r) => (
                    <Badge color={(r.accountStatus || 'active') === 'active' ? 'green' : 'red'}>
                      {r.accountStatus || 'active'}
                    </Badge>
                  )
                },
                {
                  header: 'Verification',
                  render: (r) => (
                    <Badge color={r.verification?.status === 'verified' ? 'blue' : 'slate'}>
                      {r.verification?.status || 'unverified'}
                    </Badge>
                  )
                },
                {
                  header: 'Toggle State',
                  render: (r) => (
                    <Button
                      size="sm"
                      variant={(r.accountStatus || 'active') === 'active' ? 'danger' : 'primary'}
                      onClick={() => handleStatus(r.id, (r.accountStatus || 'active') === 'active' ? 'suspended' : 'active')}
                    >
                      {(r.accountStatus || 'active') === 'active' ? 'Suspend Account' : 'Lift Suspension'}
                    </Button>
                  )
                }
              ]}
              data={users}
            />
          </Card>
        </div>
      )}

      {/* 2.4 Roles and Permissions Subsection */}
      {activeTab === 'roles' && (
        <Card>
          <CardHeader title="Platform Roles and Permissions Matrix" subtitle="Capabilities defined for each user tier" />
          <div className="p-6 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left">
                  <th className="pb-3 font-semibold">Permission / Action</th>
                  <th className="pb-3 font-semibold text-center">Free Student</th>
                  <th className="pb-3 font-semibold text-center text-amber-600">Premium Member</th>
                  <th className="pb-3 font-semibold text-center text-blue-600">Moderator</th>
                  <th className="pb-3 font-semibold text-center text-purple-600">Super Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {[
                  ['Browse Housing, Marketplace & Services', 'Yes', 'Yes', 'Yes', 'Yes'],
                  ['Add & Delete Housing Listings', 'No', 'Yes', 'Yes', 'Yes'],
                  ['Post Marketplace Items', 'No', 'Yes', 'Yes', 'Yes'],
                  ['Create Community Discussions', 'No', 'Yes', 'Yes', 'Yes'],
                  ['Post Job & Internship Opportunities', 'No', 'Yes', 'Yes', 'Yes'],
                  ['Access Admin Dashboard', 'No', 'No', 'Yes (Limited)', 'Yes (Full)'],
                  ['Moderate & Ban Users', 'No', 'No', 'Yes', 'Yes'],
                  ['Manage Financials & Platform Settings', 'No', 'No', 'No', 'Yes']
                ].map(([perm, free, prem, mod, sa], i) => (
                  <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 font-semibold text-slate-800 dark:text-slate-200">{perm}</td>
                    <td className="py-3 text-center text-slate-500">{free}</td>
                    <td className="py-3 text-center font-bold text-amber-600">{prem}</td>
                    <td className="py-3 text-center font-bold text-blue-600">{mod}</td>
                    <td className="py-3 text-center font-bold text-purple-600">{sa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 2.2 User Details Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-black flex items-center justify-center">
                  {(selectedUser.name || 'U').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">{selectedUser.name}</h3>
                  <p className="text-[10px] text-slate-500">{selectedUser.email}</p>
                </div>
              </div>
              <button onClick={() => setSelectedUser(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">Institution</span>
                  <p className="font-bold text-slate-800 dark:text-white">{selectedUser.university || 'ULK'}</p>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">Program & Year</span>
                  <p className="font-bold text-slate-800 dark:text-white">{selectedUser.program || 'Computer Science'} ({selectedUser.year || 'Y1'})</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-1">
                <p><span className="text-slate-400">Phone:</span> {selectedUser.phone || 'None'}</p>
                <p><span className="text-slate-400">Membership Tier:</span> <span className="font-bold capitalize">{selectedUser.subscription?.plan || 'free'}</span></p>
                <p><span className="text-slate-400">Account Status:</span> <span className="font-bold capitalize">{selectedUser.accountStatus || 'active'}</span></p>
                <p><span className="text-slate-400">Joined On:</span> {new Date(selectedUser.created_at).toLocaleDateString()}</p>
              </div>
            </div>

            <Button variant="secondary" className="w-full" onClick={() => setSelectedUser(null)}>
              Close Details
            </Button>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create New Student User">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Name *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Email *</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" required />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Password</label>
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" placeholder="password123" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">University</label>
              <input value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} placeholder="e.g. ULK" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Year</label>
              <select value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500">
                {['Y1', 'Y2', 'Y3', 'Y4', 'Y5', 'Y6'].map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" className="flex-1">Create User</Button>
            <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
