import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import AddExpenseModal from './AddExpense';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingDown,
  Plus,
  Trash2,
  PieChart as PieIcon,
  Sparkles,
  Edit2,
  Calendar,
  RefreshCw,
  Smartphone,
  CheckCircle2,
  Loader2,
  AlertTriangle
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const EXPENSE_CATEGORIES = ['Rent', 'Food', 'Transport', 'Shopping', 'Entertainment', 'Education', 'Healthcare', 'Utilities', 'Other'];
const INCOME_CATEGORIES = ['Allowance', 'Income', 'Refund', 'Gift', 'Other'];

export default function BudgetDashboard() {
  const toast = useToast();
  const confirm = useConfirm();
  const [budgetData, setBudgetData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editBalanceOpen, setEditBalanceOpen] = useState(false);
  const [newBalance, setNewBalance] = useState('');
  const [newMonthlyBudget, setNewMonthlyBudget] = useState('');
  const [momoPending, setMomoPending] = useState([]);
  const [momoConnected, setMomoConnected] = useState(false);
  const [momoSyncing, setMomoSyncing] = useState(false);
  const [categorizingId, setCategorizingId] = useState(null);
  const [momoLink, setMomoLink] = useState(null);
  const [momoNumberInput, setMomoNumberInput] = useState('');
  const [momoVerifying, setMomoVerifying] = useState(false);

  const fetchBudget = async () => {
    try {
      const res = await api.get('/budget');
      if (res.data.success) {
        setBudgetData(res.data.data);
        setNewBalance(res.data.data.budget?.balance || 0);
        setNewMonthlyBudget(res.data.data.budget?.monthly_budget || 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMomo = async (refresh = false) => {
    try {
      if (refresh) setMomoSyncing(true);
      const res = await api.get(`/budget/momo/transactions${refresh ? '?refresh=1' : ''}`);
      if (res.data.success) {
        setMomoPending(res.data.data.pending || []);
        setMomoConnected(Boolean(res.data.data.connected));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMomoSyncing(false);
    }
  };

  const fetchMomoLink = async () => {
    try {
      const res = await api.get('/budget/momo/verify');
      if (res.data.success) setMomoLink(res.data.data || null);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBudget();
    fetchMomo();
    fetchMomoLink();
  }, []);

  const handleVerifyMomo = async () => {
    const msisdn = momoNumberInput.trim();
    if (!msisdn) return;
    setMomoVerifying(true);
    try {
      const res = await api.post('/budget/momo/verify', { msisdn });
      if (res.data.success) {
        setMomoLink(res.data.data);
        setMomoNumberInput('');
      }
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Could not verify this number with MTN.');
    } finally {
      setMomoVerifying(false);
    }
  };

  const handleUnlinkMomo = async () => {
    try {
      await api.delete('/budget/momo/verify');
      setMomoLink(null);
      toast.success('MoMo number unlinked.');
    } catch (err) {
      toast.error('Failed to unlink your MoMo number');
    }
  };

  const handleCategorizeMomo = async (tx, category) => {
    setCategorizingId(tx.id);
    try {
      await api.post(`/budget/momo/transactions/${tx.id}/categorize`, { category });
      await Promise.all([fetchBudget(), fetchMomo()]);
      toast.success('Transaction categorized!');
    } catch (err) {
      toast.error('Failed to categorise this MoMo transaction');
    } finally {
      setCategorizingId(null);
    }
  };

  const handleUpdateBalance = async (e) => {
    e.preventDefault();
    try {
      await api.put('/budget/balance', {
        balance: Number(newBalance),
        monthly_budget: Number(newMonthlyBudget),
      });
      setEditBalanceOpen(false);
      fetchBudget();
      toast.success('Balance updated!');
    } catch (err) {
      toast.error('Failed to update balance');
    }
  };

  const handleDeleteExpense = async (id) => {
    if (await confirm({ title: 'Delete expense', message: 'Delete this expense?', tone: 'danger' })) {
      try {
        await api.delete(`/budget/expenses/${id}`);
        fetchBudget();
        toast.success('Expense deleted.');
      } catch (err) {
        toast.error('Failed to delete expense');
      }
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading your budget overview...</div>;
  }

  const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#6b7280', '#e11d48'];

  const chartData = budgetData?.byCategory
    ? Object.entries(budgetData.byCategory).map(([name, value]) => ({ name, value }))
    : [];

  const balance = budgetData?.budget?.balance || 0;
  const totalExpenses = budgetData?.totalExpenses || 0;
  const monthlyBudget = budgetData?.budget?.monthly_budget || 0;
  const percentUsed = monthlyBudget > 0 ? Math.round((totalExpenses / monthlyBudget) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Student Budget Manager 💳</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track student living allowances, MTN Mobile Money spending, room rent, and campus expenses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <Link
            to="/budgeting/insights"
            className="px-4 py-2.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold hover:bg-indigo-100 flex items-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>Smart Insights</span>
          </Link>
          <button
            onClick={() => setAddModalOpen(true)}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-2 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Account Balance Card */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Account Balance</span>
            <button
              onClick={() => setEditBalanceOpen(true)}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600"
              title="Edit Balance"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="my-3">
            <h3 className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {balance.toLocaleString()} <span className="text-sm font-semibold text-slate-400">RWF</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">Cash & MTN MoMo combined</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-600 font-semibold pt-3 border-t border-slate-100 dark:border-slate-700">
            <ArrowUpRight className="w-4 h-4" />
            <span>Available to spend</span>
          </div>
        </div>

        {/* Total Expenses Card */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Total Expenses</span>
            <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-500">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <h3 className="text-3xl font-extrabold text-rose-600">
              {totalExpenses.toLocaleString()} <span className="text-sm font-semibold text-slate-400">RWF</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">Recorded this semester</p>
          </div>
          <div className="text-xs text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-700">
            {budgetData?.expenses?.length || 0} transactions logged
          </div>
        </div>

        {/* Monthly Budget Card */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Monthly Budget</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${percentUsed > 80 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
              {percentUsed}% Used
            </span>
          </div>
          <div className="my-3">
            <h3 className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {monthlyBudget.toLocaleString()} <span className="text-sm font-semibold text-slate-400">RWF</span>
            </h3>
            <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2.5 mt-3 overflow-hidden">
              <div
                className={`h-2.5 rounded-full ${percentUsed > 80 ? 'bg-red-500' : 'bg-blue-600'}`}
                style={{ width: `${Math.min(100, percentUsed)}%` }}
              />
            </div>
          </div>
          <div className="text-xs text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-between">
            <span>Remaining:</span>
            <span className="font-bold text-slate-800 dark:text-white">
              {Math.max(0, monthlyBudget - totalExpenses).toLocaleString()} RWF
            </span>
          </div>
        </div>
      </div>

      {/* MTN MoMo Transactions — categorise what happened on your phone */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">MTN Mobile Money Activity</h3>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${momoConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {momoConnected ? 'Live' : 'Not connected'}
                </span>
                {momoPending.length > 0 && (
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded-full">
                    {momoPending.length} to categorise
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Detected from your phone (*182#). Tell us where each transaction belongs — money sent is an expense, money received is income.
              </p>
            </div>
          </div>

          <button
            onClick={() => fetchMomo(true)}
            disabled={momoSyncing}
            className="self-start sm:self-auto px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${momoSyncing ? 'animate-spin' : ''}`} />
            <span>{momoSyncing ? 'Syncing...' : 'Sync MoMo'}</span>
          </button>
        </div>

        {/* Real MTN account verification */}
        {momoLink ? (
          <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-white">
                  {momoLink.name} · verified with MTN
                </p>
                <p className="text-[11px] text-slate-500">{momoLink.msisdn}</p>
              </div>
            </div>
            <button
              onClick={handleUnlinkMomo}
              className="px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:text-rose-600 transition"
            >
              Unlink
            </button>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Link your MTN MoMo number (verified live with MTN)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                value={momoNumberInput}
                onChange={(e) => setMomoNumberInput(e.target.value)}
                placeholder="07XX XXX XXX"
                className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
              <button
                onClick={handleVerifyMomo}
                disabled={momoVerifying || !momoNumberInput.trim()}
                className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 transition shrink-0"
              >
                {momoVerifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{momoVerifying ? 'Verifying...' : 'Verify'}</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">
              We ask MTN to confirm the account holder name registered on this number.
            </p>
          </div>
        )}

        {momoPending.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 border-t border-slate-100 dark:border-slate-700">
            All caught up — no MoMo transactions waiting to be categorised.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60 border-t border-slate-100 dark:border-slate-700">
            {momoPending.map((tx) => {
              const isReceived = tx.type === 'received';
              const categories = isReceived ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              return (
                <div key={tx.id} className="py-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isReceived ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-500'}`}>
                        {isReceived ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-white">
                          {isReceived ? 'Received' : 'Sent'} {Number(tx.amount).toLocaleString()} RWF
                          <span className="font-normal text-slate-500"> {isReceived ? 'from' : 'to'} {tx.party}</span>
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          {tx.description} • {new Date(tx.occurred_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs font-bold ${isReceived ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {isReceived ? '+' : '-'}{Number(tx.amount).toLocaleString()} RWF
                    </span>
                  </div>

                  <div className="sm:pl-12">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                      {isReceived
                        ? 'Where should this money go? (added to your balance)'
                        : 'Which category does this expense belong to?'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          onClick={() => handleCategorizeMomo(tx, cat)}
                          disabled={categorizingId === tx.id}
                          className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold rounded-lg transition disabled:opacity-50"
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Budget Visuals Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Expenses by Category Pie Chart */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
              <PieIcon className="w-4 h-4 text-blue-600" />
              <span>Spending Breakdown</span>
            </h3>

            {chartData.length > 0 ? (
              <div className="h-56 relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => `${Number(value).toLocaleString()} RWF`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                No expense data recorded yet.
              </div>
            )}
          </div>

          <div className="space-y-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">
            {chartData.map((entry, index) => (
              <div key={entry.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-slate-600 dark:text-slate-300">{entry.name}</span>
                </div>
                <span className="font-bold text-slate-800 dark:text-white">{entry.value.toLocaleString()} RWF</span>
              </div>
            ))}
          </div>
        </div>

        {/* Expenses List */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Transactions ({budgetData?.expenses?.length || 0})
            </h3>
            <button
              onClick={() => setAddModalOpen(true)}
              className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
            >
              + Add
            </button>
          </div>

          {budgetData?.expenses?.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No expenses recorded yet. Click "Add Expense" to start tracking.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/60 max-h-[380px] overflow-y-auto pr-1">
              {budgetData?.expenses?.map((exp) => (
                <div key={exp.id} className="py-3.5 flex items-center justify-between gap-3 group">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs font-bold shrink-0">
                      {exp.category.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-white truncate">
                        {exp.description || exp.category}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        {exp.category} • {new Date(exp.date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
                    <span className="text-xs font-bold text-rose-600">
                      -{Number(exp.amount).toLocaleString()} RWF
                    </span>
                    <button
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 transition-opacity"
                      title="Delete expense"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Balance Modal */}
      {editBalanceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-sm w-full p-6 border border-slate-100 dark:border-slate-700 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Update Balances</h3>
            <form onSubmit={handleUpdateBalance} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Current Account Balance (RWF)
                </label>
                <input
                  type="number"
                  value={newBalance}
                  onChange={(e) => setNewBalance(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Monthly Budget Target (RWF)
                </label>
                <input
                  type="number"
                  value={newMonthlyBudget}
                  onChange={(e) => setNewMonthlyBudget(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditBalanceOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Expense Modal */}
      <AddExpenseModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onExpenseAdded={fetchBudget}
      />
    </div>
  );
}
