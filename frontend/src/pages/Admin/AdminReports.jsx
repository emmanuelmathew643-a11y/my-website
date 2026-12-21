import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, StatCard, Card, CardHeader, DataTable, Badge, Button, Modal, useToast, useConfirm } from './components/AdminUI';
import { Flag, Clock, CheckCircle, XCircle, Trash2, Search, AlertOctagon, FileText, Check } from 'lucide-react';

export default function AdminReports() {
  const [reports, setReports] = useState([]);
  const [pending, setPending] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('new'); // 'new' | 'investigations' | 'resolved'
  const [selected, setSelected] = useState(null);
  const [investigationNotes, setInvestigationNotes] = useState('');
  const toast = useToast();
  const confirm = useConfirm();

  const fetchData = async () => {
    setLoading(true);
    let statusParam = 'all';
    if (activeTab === 'new') statusParam = 'pending';
    if (activeTab === 'investigations') statusParam = 'investigating';
    if (activeTab === 'resolved') statusParam = 'resolved';

    try {
      const res = await adminApi.get('/reports', { params: { status: statusParam } });
      if (res.data.success) {
        setReports(res.data.data.reports);
        setPending(res.data.data.pending);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [activeTab]);

  const resolve = async (id, status, note) => {
    try {
      await adminApi.put(`/reports/${id}/status`, { status, action_note: note });
      setSelected(null);
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const moveToInvestigation = async (id) => {
    try {
      await adminApi.put(`/reports/${id}/status`, { status: 'investigating', action_note: 'Case assigned to moderator for review' });
      toast.success('Case moved to Active Investigations queue.');
      fetchData();
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete report', message: 'Delete this report record?', tone: 'danger' }))) return;
    try { await adminApi.delete(`/reports/${id}`); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Reports Center"
          subtitle="Triaging student complaints, fraud investigations, and resolved safety disputes"
        />
        {/* Blueprint 10: New Reports, Investigations, Resolved Cases */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'new' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('new')}
          >
            <AlertOctagon className="w-4 h-4 mr-1 text-red-500" />
            New Reports ({pending})
          </Button>
          <Button
            variant={activeTab === 'investigations' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('investigations')}
          >
            <Clock className="w-4 h-4 mr-1 text-amber-500" />
            Investigations
          </Button>
          <Button
            variant={activeTab === 'resolved' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('resolved')}
          >
            <CheckCircle className="w-4 h-4 mr-1 text-emerald-500" />
            Resolved Cases
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Total Safety Reports" value={reports.length} icon={Flag} color="red" />
        <StatCard title="Pending Review" value={pending} icon={Clock} color="amber" />
        <StatCard title="Resolution Rate" value="94.2%" icon={CheckCircle} color="green" />
      </div>

      <Card>
        <CardHeader
          title={
            activeTab === 'new'
              ? 'New Incoming Reports'
              : activeTab === 'investigations'
              ? 'Active Case Investigations'
              : 'Resolved & Closed Cases'
          }
          subtitle="Click review to inspect reported listing, message logs, and take moderator action"
        />
        <DataTable
          loading={loading}
          columns={[
            {
              header: 'Reported Content Type',
              render: (r) => (
                <div className="flex items-center gap-2">
                  <Badge color="blue">{r.item_type}</Badge>
                  <span className="font-mono text-[10px] text-slate-400">#{(r.item_id || '').slice(0, 8)}</span>
                </div>
              )
            },
            {
              header: 'Allegation / Issue',
              render: (r) => (
                <div className="max-w-xs">
                  <p className="font-semibold text-xs text-slate-800 dark:text-slate-200">{r.reason}</p>
                  {r.action_note && (
                    <p className="text-[10px] text-slate-500 mt-0.5">Note: {r.action_note}</p>
                  )}
                </div>
              )
            },
            {
              header: 'Reported By',
              render: (r) => <span className="font-mono text-xs">{r.reported_by || 'Anonymous Student'}</span>
            },
            {
              header: 'Status',
              render: (r) => (
                <Badge color={r.status === 'pending' ? 'red' : r.status === 'investigating' ? 'amber' : 'green'}>
                  {r.status || 'pending'}
                </Badge>
              )
            },
            {
              header: 'Actions',
              render: (r) => (
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setSelected(r)} title="Review Case">
                    <FileText className="w-4 h-4 text-blue-500" />
                  </Button>
                  {r.status === 'pending' && (
                    <Button variant="ghost" size="sm" onClick={() => moveToInvestigation(r.id)} title="Investigate">
                      <Clock className="w-4 h-4 text-amber-500" />
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete Record">
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              )
            },
          ]}
          data={reports}
          emptyText={`No reports currently under "${activeTab}" tab.`}
        />
      </Card>

      {/* Case Review Modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="Investigate & Resolve Report">
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Item Type</p>
                <p className="font-semibold text-slate-900 dark:text-white capitalize">{selected.item_type}</p>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="font-bold text-slate-400 uppercase text-[10px]">Reference ID</p>
                <p className="font-mono text-slate-900 dark:text-white">{selected.item_id}</p>
              </div>
            </div>

            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl">
              <p className="font-bold text-red-700 dark:text-red-300 text-[10px] uppercase">Reason for Report</p>
              <p className="text-red-900 dark:text-red-200 mt-1 leading-relaxed">{selected.reason}</p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Resolution Action Note
              </label>
              <textarea
                rows={2}
                value={investigationNotes}
                onChange={(e) => setInvestigationNotes(e.target.value)}
                placeholder="Document action taken (e.g., Landlord contacted, product removed, warning sent)..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                variant="primary"
                onClick={() => resolve(selected.id, 'resolved', investigationNotes || 'Case reviewed and resolved by admin')}
              >
                <Check className="w-3.5 h-3.5 mr-1" />
                Resolve Case
              </Button>
              <Button
                variant="secondary"
                onClick={() => resolve(selected.id, 'dismissed', investigationNotes || 'No violation found upon inspection')}
              >
                <XCircle className="w-3.5 h-3.5 mr-1 text-slate-400" />
                Dismiss Report
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
