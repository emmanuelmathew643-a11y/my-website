import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, DataTable, Badge, Button, SearchInput, Modal, useToast, useConfirm } from './components/AdminUI';
import { ShieldCheck, ShieldX, CheckCircle, XCircle, Clock, FileText, ExternalLink } from 'lucide-react';

const typeColor = { student: 'blue', seller: 'amber', agent: 'purple' };
const statusColor = { pending: 'amber', approved: 'green', rejected: 'red' };

const DETAIL_LABELS = {
  full_name: 'Full name',
  university: 'University',
  student_id: 'Student ID',
  national_id: 'National ID',
  phone: 'Phone',
  business_name: 'Business name',
  agency_name: 'Agency name',
  tin: 'TIN / RDB number',
};

export default function AdminVerifications() {
  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [working, setWorking] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/verification-requests', { params: { status, search } });
      if (res.data.success) {
        setRequests(res.data.data.requests || []);
        setCounts(res.data.data.counts || { pending: 0, approved: 0, rejected: 0 });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRequests(); }, [status, search]);

  const handleApprove = async (req) => {
    if (!(await confirm({
      title: 'Approve verification',
      message: `Verify ${req.user_name} as a ${req.type}? Their badge will become visible immediately.`,
      tone: 'primary',
    }))) return;

    setWorking(true);
    try {
      await adminApi.put(`/verification-requests/${req.id}`, { action: 'approve' });
      toast.success(`${req.user_name} is now a verified ${req.type}.`);
      setSelected(null);
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleReject = async (req) => {
    if (!reason.trim()) {
      toast.error('Please enter a reason so the applicant knows what to fix.');
      return;
    }
    setWorking(true);
    try {
      await adminApi.put(`/verification-requests/${req.id}`, { action: 'reject', reason: reason.trim() });
      toast.success(`Request from ${req.user_name} was rejected.`);
      setSelected(null);
      setRejecting(false);
      setReason('');
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setWorking(false);
    }
  };

  const openReview = (req) => {
    setSelected(req);
    setRejecting(false);
    setReason('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Verifications"
          subtitle={`${counts.pending} request${counts.pending === 1 ? '' : 's'} awaiting your review`}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant={status === 'pending' ? 'primary' : 'secondary'} onClick={() => setStatus('pending')}>
            <Clock className="w-4 h-4 mr-1" /> Pending ({counts.pending})
          </Button>
          <Button variant={status === 'approved' ? 'primary' : 'secondary'} onClick={() => setStatus('approved')}>
            <CheckCircle className="w-4 h-4 mr-1" /> Approved ({counts.approved})
          </Button>
          <Button variant={status === 'rejected' ? 'primary' : 'secondary'} onClick={() => setStatus('rejected')}>
            <XCircle className="w-4 h-4 mr-1" /> Rejected ({counts.rejected})
          </Button>
          <Button variant={status === 'all' ? 'primary' : 'secondary'} onClick={() => setStatus('all')}>
            All
          </Button>
        </div>
      </div>

      <Card>
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by applicant name or email..." />
        </div>

        <DataTable
          loading={loading}
          columns={[
            {
              header: 'Applicant',
              render: (r) => (
                <div>
                  <p className="font-bold text-slate-900 dark:text-white text-xs">{r.user_name}</p>
                  <p className="text-[10px] text-slate-500">{r.user_email}</p>
                </div>
              ),
            },
            {
              header: 'Requested Type',
              render: (r) => <Badge color={typeColor[r.type] || 'slate'}>{r.type}</Badge>,
            },
            {
              header: 'Documents',
              render: (r) => (
                <span className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                  <FileText className="w-3.5 h-3.5" /> {(r.documents || []).length}
                </span>
              ),
            },
            {
              header: 'Submitted',
              render: (r) => (
                <span className="text-xs text-slate-500">
                  {r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : '—'}
                </span>
              ),
            },
            {
              header: 'Status',
              render: (r) => <Badge color={statusColor[r.status] || 'slate'}>{r.status}</Badge>,
            },
            {
              header: 'Actions',
              render: (r) => (
                <Button variant="secondary" size="sm" onClick={() => openReview(r)}>
                  <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                  {r.status === 'pending' ? 'Review' : 'View'}
                </Button>
              ),
            },
          ]}
          data={requests}
          emptyText={status === 'pending' ? 'No verification requests awaiting review.' : 'No requests found.'}
        />
      </Card>

      {/* Review modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Verification request — ${selected.user_name}` : ''}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color={typeColor[selected.type] || 'slate'}>Requested: {selected.type}</Badge>
              <Badge color={statusColor[selected.status] || 'slate'}>{selected.status}</Badge>
              <span className="text-[11px] text-slate-400">
                Submitted {selected.submitted_at ? new Date(selected.submitted_at).toLocaleString() : '—'}
              </span>
            </div>

            {/* Submitted details */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Submitted information
              </div>
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                {Object.entries(selected.details || {}).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 text-xs">
                    <span className="text-slate-400">{DETAIL_LABELS[k] || k}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-right break-words">
                      {v || '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Documents */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Uploaded documents ({(selected.documents || []).length})
              </div>
              <div className="p-4 flex flex-wrap gap-3">
                {(selected.documents || []).length === 0 && (
                  <p className="text-xs text-slate-400">No documents were attached.</p>
                )}
                {(selected.documents || []).map((doc, i) => (
                  <a
                    key={i}
                    href={doc}
                    target="_blank"
                    rel="noreferrer"
                    className="relative group w-28 h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
                    title="Open full size"
                  >
                    <img src={doc} alt={`Document ${i + 1}`} className="w-full h-full object-cover" />
                    <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition flex items-center justify-center">
                      <ExternalLink className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition" />
                    </span>
                  </a>
                ))}
              </div>
            </div>

            {selected.status === 'rejected' && selected.rejection_reason && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                <ShieldX className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <p className="text-xs text-red-700 dark:text-red-400">{selected.rejection_reason}</p>
              </div>
            )}

            {selected.status === 'pending' && (
              <>
                {rejecting && (
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    placeholder="Reason for rejection (shown to the applicant, e.g. 'ID photo is blurred, please re-upload')."
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400 text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                )}

                <div className="flex flex-col sm:flex-row gap-2 justify-end">
                  {rejecting ? (
                    <>
                      <Button variant="secondary" onClick={() => { setRejecting(false); setReason(''); }} disabled={working}>
                        Back
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => handleReject(selected)}
                        disabled={working}
                      >
                        <ShieldX className="w-4 h-4 mr-1" /> Confirm rejection
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="secondary" onClick={() => setRejecting(true)} disabled={working}>
                        <ShieldX className="w-4 h-4 mr-1" /> Reject
                      </Button>
                      <Button
                        variant="success"
                        onClick={() => handleApprove(selected)}
                        disabled={working}
                      >
                        <ShieldCheck className="w-4 h-4 mr-1" /> Approve verification
                      </Button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
