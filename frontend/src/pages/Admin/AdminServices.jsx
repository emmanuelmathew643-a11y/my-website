import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, useToast, useConfirm } from './components/AdminUI';
import { Building2, Trash2, AlertCircle, Phone, ShieldCheck, CheckCircle, XCircle, Clock } from 'lucide-react';

export default function AdminServices() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('listings'); // 'listings' | 'providers' | 'complaints'
  const [pendingOnly, setPendingOnly] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  // Providers derived from real service listings
  const [providers, setProviders] = useState([]);

  // Service complaints sourced from real reports
  const [complaints, setComplaints] = useState([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/services', { params: { search } });
      if (res.data.success) {
        setItems(res.data.data.services || []);
        setProviders(res.data.data.providers || []);
      }
      const reportsRes = await adminApi.get('/reports', { params: { type: 'service' } });
      if (reportsRes.data.success) {
        setComplaints((reportsRes.data.data.reports || []).map(r => ({
          id: r.id,
          serviceName: r.itemTitle || r.item_id,
          provider: r.itemOwner || 'Unknown provider',
          complainant: r.reportedByName || 'Student user',
          issue: r.reason || 'No details provided',
          status: r.status,
          date: r.created_at
        })));
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [search]);

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete service listing', message: 'Delete this service listing?', tone: 'danger' }))) return;
    try { await adminApi.delete(`/services/${id}`); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleStatus = async (id, status) => {
    try {
      await adminApi.put(`/services/${id}/status`, { status });
      await fetchData();
      toast.success(status === 'available' ? 'Service approved and published.' : 'Service rejected.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update service status.');
    }
  };

  const isPending = (s) => s.status === 'pending';
  const pendingServices = items.filter(isPending);
  const visibleItems = pendingOnly ? pendingServices : items;

  const handleResolveComplaint = async (id) => {
    try {
      await adminApi.put(`/reports/${id}/status`, { status: 'resolved', action_note: 'Service dispute resolved by admin' });
      await fetchData();
      toast.success('Dispute resolved.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to resolve dispute.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Services Management"
          subtitle="Manage student services, verified freelancer providers, and service dispute complaints"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'listings' ? 'primary' : 'secondary'}
            onClick={() => { setActiveTab('listings'); setPendingOnly(false); }}
          >
            <Building2 className="w-4 h-4 mr-1" /> Service Listings ({items.length})
          </Button>
          <Button
            variant={activeTab === 'listings' && pendingOnly ? 'primary' : 'secondary'}
            onClick={() => { setActiveTab('listings'); setPendingOnly((v) => !v); }}
          >
            <Clock className="w-4 h-4 mr-1" /> Pending ({pendingServices.length})
          </Button>
          <Button
            variant={activeTab === 'providers' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('providers')}
          >
            <ShieldCheck className="w-4 h-4 mr-1" /> Providers ({providers.length})
          </Button>
          <Button
            variant={activeTab === 'complaints' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('complaints')}
          >
            <AlertCircle className="w-4 h-4 mr-1 text-red-500" /> Complaints ({complaints.length})
          </Button>
        </div>
      </div>

      {/* 7.1 Service Listings */}
      {activeTab === 'listings' && (
        <Card>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <SearchInput value={search} onChange={setSearch} placeholder="Search student services..." />
          </div>
          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Service',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-cyan-100 dark:bg-cyan-950/40 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-cyan-600" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.title}</p>
                      <p className="text-[10px] text-slate-500">{r.category}</p>
                    </div>
                  </div>
                )
              },
              { header: 'Provider', accessor: 'providerName' },
              {
                header: 'Pricing',
                render: (r) => <span className="font-bold text-xs">{Number(r.price || 0).toLocaleString()} RWF</span>
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={r.status === 'available' || r.status === 'active' || !r.status ? 'green' : r.status === 'pending' ? 'amber' : 'red'}>
                    {r.status === 'available' ? 'approved' : (r.status || 'active')}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex items-center gap-1">
                    {isPending(r) && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'available')} title="Approve & publish">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'rejected')} title="Reject">
                          <XCircle className="w-3.5 h-3.5 text-red-500" />
                        </Button>
                      </>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete">
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                )
              },
            ]}
            data={visibleItems}
            emptyText={pendingOnly ? 'No services awaiting approval.' : 'No services posted yet.'}
          />
        </Card>
      )}

      {/* 7.2 Service Providers */}
      {activeTab === 'providers' && (
        <Card>
          <CardHeader title="Verified Student & Campus Providers" subtitle="Screened providers offering peer moving, repair, and tutoring services" />
          <DataTable
            columns={[
              {
                header: 'Provider Business / Freelancer',
                render: (p) => (
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white text-xs">{p.name}</p>
                    <p className="text-[10px] text-slate-500">{(p.categories || []).join(', ') || '—'}</p>
                  </div>
                )
              },
              {
                header: 'Contact',
                render: (p) => (
                  <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <Phone className="w-3 h-3 text-slate-400" />
                    <span>{p.contact || p.email || '—'}</span>
                  </div>
                )
              },
              {
                header: 'Active Listings',
                render: (p) => (
                  <div className="text-xs">
                    <p className="font-bold text-slate-900 dark:text-white">{p.listings} listing{p.listings === 1 ? '' : 's'}</p>
                    <span className="text-[10px] text-slate-400">{(p.categories || []).length} categor{(p.categories || []).length === 1 ? 'y' : 'ies'}</span>
                  </div>
                )
              },
              {
                header: 'Verification Status',
                render: (p) => (
                  <Badge color={p.verified ? 'green' : 'slate'}>{p.verified ? 'Verified Partner' : 'Student Provider'}</Badge>
                )
              },
              {
                header: 'Action',
                render: (p) => (
                  <Button size="sm" variant="secondary" onClick={() => navigate('/services')}>
                    View Listings
                  </Button>
                )
              }
            ]}
            data={providers}
            emptyText="No service providers yet."
          />
        </Card>
      )}

      {/* 7.3 Service Complaints */}
      {activeTab === 'complaints' && (
        <Card>
          <CardHeader title="Service Delivery Complaints" subtitle="Student dispute mediation center" />
          <DataTable
            columns={[
              {
                header: 'Disputed Service',
                render: (c) => (
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white text-xs">{c.serviceName}</p>
                    <p className="text-[10px] text-slate-500">Provider: {c.provider}</p>
                  </div>
                )
              },
              {
                header: 'Student Complainant',
                render: (c) => (
                  <div className="text-xs">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{c.complainant}</p>
                    <p className="text-[10px] text-slate-400">Filed on: {c.date ? new Date(c.date).toLocaleDateString() : '—'}</p>
                  </div>
                )
              },
              {
                header: 'Issue Details',
                render: (c) => (
                  <div className="text-xs max-w-xs">
                    <p className="text-red-600 dark:text-red-400 font-semibold">{c.issue}</p>
                    <div className="mt-1">
                      <Badge color={c.status === 'resolved' ? 'green' : 'amber'}>{c.status || 'pending'}</Badge>
                    </div>
                  </div>
                )
              },
              {
                header: 'Resolution Actions',
                render: (c) => (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => toast.info('Contact the provider directly to mediate a refund.')}>
                      Contact Provider
                    </Button>
                    <Button size="sm" variant="primary" disabled={c.status === 'resolved'} onClick={() => handleResolveComplaint(c.id)}>
                      Resolve Dispute
                    </Button>
                  </div>
                )
              }
            ]}
            data={complaints}
            emptyText="No outstanding service complaints."
          />
        </Card>
      )}
    </div>
  );
}
