import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import axios from 'axios';
import { apiBaseUrl } from '../../utils/apiUrl';
import { PageHeader, StatCard, Card, CardHeader, DataTable, Badge, Button, SearchInput, Pagination, Modal, useToast, useConfirm } from './components/AdminUI';
import { CreditCard, DollarSign, CheckCircle, Clock, XCircle, Smartphone, Image as ImageIcon, ExternalLink } from 'lucide-react';

// Helper to call payments admin endpoints with the admin token
const paymentsApi = axios.create({ baseURL: `${apiBaseUrl}/payments` });
paymentsApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('adminToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default function AdminPayments() {
  const toast = useToast();
  const confirm = useConfirm();
  const [txns, setTxns] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [reviewedPayments, setReviewedPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('all');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [screenshotModal, setScreenshotModal] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/transactions', { params: { search, method, page } });
      if (res.data.success) {
        setTxns(res.data.data.transactions);
        setTotal(res.data.data.total);
        setPages(res.data.data.pages);
      }
    } catch (err) {
      console.error(err);
    }
    try {
      // Fetch all MoMo submissions from the payments endpoint
      const allRes = await paymentsApi.get('/admin/all');
      if (allRes.data.success) {
        const all = allRes.data.data || [];
        setPendingPayments(all.filter((p) => p.status === 'pending'));
        setReviewedPayments(all.filter((p) => p.status !== 'pending'));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [search, method, page]);

  const handleConfirm = async (paymentId) => {
    if (!(await confirm({ title: 'Approve payment', message: 'Confirm this MoMo payment and activate Premium for the user?', tone: 'primary' }))) return;
    setBusyId(paymentId);
    try {
      await paymentsApi.post(`/admin-confirm/${paymentId}`);
      toast.success('Payment approved and Premium activated.');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      await paymentsApi.post(`/admin-reject/${rejectTarget.id}`, { reason: rejectReason });
      toast.success('Payment rejected. The student will be notified.');
      setRejectTarget(null);
      setRejectReason('');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message);
    } finally {
      setBusyId(null);
    }
  };

  const screenshotUrl = (r) => (r.screenshot_url?.startsWith('http') ? r.screenshot_url : r.screenshot_url);

  return (
    <div>
      <PageHeader title="Payments & Transactions" subtitle="Review MoMo payment screenshots and manage all payment records" />

      {/* Pending MoMo payments */}
      {pendingPayments.length > 0 && (
        <Card className="mb-6 border-amber-200 dark:border-amber-800">
          <CardHeader
            title={`Pending MoMo Payments (${pendingPayments.length})`}
            subtitle="Verify the uploaded screenshot, then approve or reject each payment"
          />
          <DataTable
            columns={[
              { header: 'Student', render: (r) => (
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{r.user_name}</p>
                  <p className="text-[10px] text-slate-500">{r.user_email}</p>
                </div>
              ) },
              { header: 'Phone', render: (r) => <span className="font-mono">{r.phone}</span> },
              { header: 'Amount', render: (r) => <span className="font-bold">{Number(r.amount || 0).toLocaleString()} {r.currency}</span> },
              { header: 'Cycle', render: (r) => <Badge color="blue">{r.billing_cycle}</Badge> },
              { header: 'Screenshot', render: (r) => (
                r.screenshot_url ? (
                  <button
                    onClick={() => setScreenshotModal(r)}
                    className="flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> View proof
                  </button>
                ) : (
                  <span className="text-[11px] text-rose-500 font-semibold">No screenshot</span>
                )
              ) },
              { header: 'Date', render: (r) => new Date(r.created_at).toLocaleDateString() },
              { header: 'Action', render: (r) => (
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="success" disabled={busyId === r.id} onClick={() => handleConfirm(r.id)}>
                    <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" /> Approve</span>
                  </Button>
                  <Button size="sm" variant="danger" disabled={busyId === r.id} onClick={() => { setRejectTarget(r); setRejectReason(''); }}>
                    <span className="flex items-center gap-1"><XCircle className="w-3.5 h-3.5" /> Reject</span>
                  </Button>
                </div>
              ) },
            ]}
            data={pendingPayments}
            emptyText="No pending payments"
          />
        </Card>
      )}

      {/* Reviewed MoMo payments */}
      {reviewedPayments.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Reviewed MoMo Payments" subtitle="Previously approved or rejected submissions" />
          <DataTable
            columns={[
              { header: 'Student', render: (r) => (
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{r.user_name}</p>
                  <p className="text-[10px] text-slate-500">{r.user_email}</p>
                </div>
              ) },
              { header: 'Amount', render: (r) => <span className="font-bold">{Number(r.amount || 0).toLocaleString()} {r.currency}</span> },
              { header: 'Screenshot', render: (r) => (
                r.screenshot_url ? (
                  <button onClick={() => setScreenshotModal(r)} className="flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline">
                    <ImageIcon className="w-3.5 h-3.5" /> View
                  </button>
                ) : <span className="text-[11px] text-slate-400">—</span>
              ) },
              { header: 'Status', render: (r) => (
                <Badge color={r.status === 'succeeded' ? 'green' : 'red'}>{r.status === 'succeeded' ? 'approved' : r.status}</Badge>
              ) },
              { header: 'Reason', render: (r) => <span className="text-[11px] text-slate-500">{r.rejection_reason || '—'}</span> },
              { header: 'Date', render: (r) => new Date(r.reviewed_at || r.completed_at || r.created_at).toLocaleDateString() },
            ]}
            data={reviewedPayments}
            emptyText="No reviewed payments yet"
          />
        </Card>
      )}

      <Card>
        <CardHeader title="All Transactions" subtitle={`${total} total transactions`} />
        <div className="p-4 flex flex-col sm:flex-row gap-3 border-b border-slate-200 dark:border-slate-800">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name or transaction ID..." />
          <select value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500">
            <option value="all">All Methods</option>
            <option value="momo">MTN MoMo</option>
          </select>
        </div>
        <DataTable
          loading={loading}
          columns={[
            { header: 'User', render: (r) => (
              <div>
                <p className="font-bold text-slate-900 dark:text-white">{r.userName}</p>
                <p className="text-[10px] text-slate-500">{r.userEmail}</p>
              </div>
            ) },
            { header: 'Transaction ID', render: (r) => <span className="font-mono text-[10px] text-blue-600">{r.transactionId}</span> },
            { header: 'Amount', render: (r) => <span className="font-bold">{Number(r.amount || 0).toLocaleString()} {r.currency}</span> },
            { header: 'Method', render: (r) => (
              <Badge color="amber">{r.paymentMethod === 'momo' ? 'MTN MoMo' : r.paymentMethod}</Badge>
            ) },
            { header: 'Cycle', render: (r) => <Badge color="purple">{r.billing_cycle}</Badge> },
            { header: 'Date', render: (r) => new Date(r.upgraded_at).toLocaleDateString() },
            { header: 'Status', render: (r) => <Badge color="green">success</Badge> },
          ]}
          data={txns}
          emptyText="No transactions found"
        />
        <Pagination page={page} pages={pages} onPageChange={setPage} />
      </Card>

      {/* Screenshot review modal */}
      <Modal open={Boolean(screenshotModal)} onClose={() => setScreenshotModal(null)} title="Payment Screenshot">
        {screenshotModal && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-400">Student</p>
                <p className="font-bold text-slate-800 dark:text-white">{screenshotModal.user_name}</p>
              </div>
              <div>
                <p className="text-slate-400">Amount</p>
                <p className="font-bold text-slate-800 dark:text-white">{Number(screenshotModal.amount || 0).toLocaleString()} {screenshotModal.currency}</p>
              </div>
              <div>
                <p className="text-slate-400">MoMo phone</p>
                <p className="font-mono font-bold text-slate-800 dark:text-white">{screenshotModal.phone}</p>
              </div>
              <div>
                <p className="text-slate-400">Transaction ref.</p>
                <p className="font-mono font-bold text-slate-800 dark:text-white">{screenshotModal.transaction_ref || '—'}</p>
              </div>
            </div>
            {screenshotModal.note && (
              <div className="text-xs">
                <p className="text-slate-400">Note from student</p>
                <p className="text-slate-700 dark:text-slate-200">{screenshotModal.note}</p>
              </div>
            )}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-900/50">
              <img src={screenshotUrl(screenshotModal)} alt="Payment screenshot" className="w-full max-h-[60vh] object-contain" />
            </div>
            <a
              href={screenshotUrl(screenshotModal)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open in new tab
            </a>
            {screenshotModal.status === 'pending' && (
              <div className="flex items-center gap-2 pt-1">
                <Button variant="success" disabled={busyId === screenshotModal.id} onClick={() => { handleConfirm(screenshotModal.id); setScreenshotModal(null); }}>
                  <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" /> Approve payment</span>
                </Button>
                <Button variant="danger" disabled={busyId === screenshotModal.id} onClick={() => { setRejectTarget(screenshotModal); setRejectReason(''); setScreenshotModal(null); }}>
                  <span className="flex items-center gap-1"><XCircle className="w-3.5 h-3.5" /> Reject</span>
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Reject modal */}
      <Modal open={Boolean(rejectTarget)} onClose={() => { setRejectTarget(null); setRejectReason(''); }} title="Reject payment">
        {rejectTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Reject the payment from <span className="font-bold">{rejectTarget.user_name}</span>? The student will be told the reason so they can resubmit a correct screenshot.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Reason (shown to the student)</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="e.g. The screenshot does not show a completed transaction."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="danger" disabled={busyId === rejectTarget.id} onClick={handleReject}>Confirm rejection</Button>
              <Button variant="ghost" onClick={() => { setRejectTarget(null); setRejectReason(''); }}>Cancel</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
