import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import {
  CreditCard,
  Smartphone,
  Banknote,
  Building,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  Wallet,
  Copy,
  Check
} from 'lucide-react';

const paymentMethods = [
  {
    id: 'mtn-momo',
    name: 'MTN Mobile Money (MoMo)',
    icon: Smartphone,
    color: 'text-amber-600',
    bg: 'bg-amber-50 dark:bg-amber-900/30',
    border: 'border-amber-100 dark:border-amber-800',
    desc: 'Dial *182# to access all MoMo services. Most widely used in Rwanda.',
    details: ['Send money', 'Pay bills', 'Buy airtime', 'Cash out at agents'],
  },
  {
    id: 'airtel-money',
    name: 'Airtel Money',
    icon: Smartphone,
    color: 'text-rose-600',
    bg: 'bg-rose-50 dark:bg-rose-900/30',
    border: 'border-rose-100 dark:border-rose-800',
    desc: 'Dial *500# for Airtel Money menu. Alternative mobile wallet.',
    details: ['Send money', 'Pay bills', 'Buy bundles'],
  },
  {
    id: 'visa',
    name: 'Visa / Mastercard',
    icon: CreditCard,
    color: 'text-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-900/30',
    border: 'border-blue-100 dark:border-blue-800',
    desc: 'Accepted at major merchants, hotels, and online stores.',
    details: ['Card payments', 'Online shopping', 'ATM withdrawals'],
  },
  {
    id: 'bank-transfer',
    name: 'Bank Transfer',
    icon: Building,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 dark:bg-emerald-900/30',
    border: 'border-emerald-100 dark:border-emerald-800',
    desc: 'Transfer between bank accounts via BK, Equity, BPR, or I&M Bank.',
    details: ['BK', 'Equity Bank', 'BPR Atlas Mara', 'I&M Bank'],
  },
  {
    id: 'cash',
    name: 'Cash',
    icon: Banknote,
    color: 'text-slate-600',
    bg: 'bg-slate-50 dark:bg-slate-900/30',
    border: 'border-slate-100 dark:border-slate-700',
    desc: 'Rwandan Franc (RWF) accepted everywhere. Small markets are cash-only.',
    details: ['Market purchases', 'Small vendors', 'Transport fares'],
  },
];

const formatWhen = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function Payment() {
  const [selectedMethod, setSelectedMethod] = useState(null);
  const [copied, setCopied] = useState(null);
  const [filter, setFilter] = useState('all');
  const [transactions, setTransactions] = useState([]);
  const [monthlyBudget, setMonthlyBudget] = useState(0);
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    const loadData = async () => {
      const out = [];
      try {
        const budgetRes = await api.get('/budget');
        const d = budgetRes.data?.data;
        if (d) {
          setBalance(Number(d.budget?.balance) || 0);
          setMonthlyBudget(Number(d.budget?.monthly_budget) || 0);
          (d.expenses || []).forEach(e => {
            out.push({
              id: e.id,
              type: 'out',
              title: e.category || 'Expense',
              desc: e.description || 'Tracked expense',
              amount: Number(e.amount) || 0,
              method: 'Tracked Expense',
              date: formatWhen(e.date)
            });
          });
        }
      } catch (err) { console.error('Error loading budget transactions', err); }
      try {
        const payRes = await api.get('/payments/my-payments');
        (payRes.data?.data || []).forEach(p => {
          const label = 'MTN Mobile Money';
          const statusLabel = p.status === 'succeeded'
            ? 'Paid'
            : p.status === 'pending'
              ? 'Awaiting admin review'
              : p.status === 'rejected'
                ? 'Rejected'
                : 'Failed';
          out.push({
            id: p.id,
            type: 'out',
            title: 'Premium Subscription',
            desc: `Premium subscription • ${statusLabel}`,
            amount: Number(p.amount) || 0,
            method: label,
            date: formatWhen(p.created_at)
          });
        });
      } catch (err) { console.error('Error loading payments', err); }
      out.sort((a, b) => new Date(b.date) - new Date(a.date));
      setTransactions(out);
    };
    loadData();
  }, []);

  const filteredTx = transactions.filter((t) => {
    if (filter === 'all') return true;
    if (filter === 'in') return t.type === 'in';
    if (filter === 'out') return t.type === 'out';
    return true;
  });

  const totalOut = transactions.filter((t) => t.type === 'out').reduce((s, t) => s + t.amount, 0);

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Payment & Transactions</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Manage payment methods and view your transaction history.
        </p>
      </div>

      {/* Balance Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-5 text-white shadow-lg shadow-blue-500/20">
          <p className="text-xs font-semibold text-blue-100 uppercase tracking-wider">Current Balance</p>
          <p className="text-3xl font-extrabold mt-2">{balance.toLocaleString()} RWF</p>
          <div className="flex items-center gap-1.5 mt-2 text-xs text-blue-100">
            <Wallet className="w-3.5 h-3.5" /> Total available
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600">
              <Wallet className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Monthly Budget</p>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">{monthlyBudget.toLocaleString()} RWF</p>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-600">
              <ArrowUpRight className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Spent</p>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">{totalOut.toLocaleString()} RWF</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payment Methods */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Payment Methods</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {paymentMethods.map((m) => {
              const Icon = m.icon;
              const isSelected = selectedMethod?.id === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMethod(isSelected ? null : m)}
                  className={`p-4 rounded-2xl border bg-white dark:bg-slate-800 cursor-pointer transition-all hover:shadow-md ${
                    isSelected ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800' : m.border
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl ${m.bg} ${m.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-bold text-slate-800 dark:text-white truncate">{m.name}</h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{m.desc}</p>
                    </div>
                  </div>
                  {isSelected && (
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">Services:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.details.map((d, i) => (
                          <span key={i} className="px-2 py-1 bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 rounded-md text-[10px] font-medium">
                            {d}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick USSD Codes */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-3">Quick Payment USSD Codes</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { code: '*182#', desc: 'MTN MoMo Main Menu' },
                { code: '*182*1*1#', desc: 'Send MoMo Money' },
                { code: '*182*6*1#', desc: 'Check MoMo Balance' },
                { code: '*500#', desc: 'Airtel Money Menu' },
              ].map((c, i) => (
                <div
                  key={i}
                  onClick={() => copyText(c.code)}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 hover:border-blue-200 dark:hover:border-blue-800 cursor-pointer group"
                >
                  <div>
                    <div className="font-mono text-xs font-bold text-blue-600">{c.code}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{c.desc}</div>
                  </div>
                  {copied === c.code ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-500" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Transaction History */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white">Transaction History</h3>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1.5 mb-4 bg-slate-100 dark:bg-slate-900/50 p-1 rounded-xl">
            {[
              { key: 'all', label: 'All' },
              { key: 'in', label: 'Received' },
              { key: 'out', label: 'Sent' },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                  filter === f.key
                    ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {filteredTx.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No transactions yet. Expenses you track and premium payments will appear here.</p>
            ) : (
              filteredTx.map((t) => (
              <div key={t.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors">
                <div className={`p-2 rounded-lg ${t.type === 'in' ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600' : 'bg-rose-100 dark:bg-rose-900/40 text-rose-600'}`}>
                  {t.type === 'in' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-800 dark:text-white truncate">{t.title}</div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <span className="truncate">{t.desc}</span>
                    <span>•</span>
                    <span className="shrink-0">{t.method}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`text-xs font-bold ${t.type === 'in' ? 'text-emerald-600' : 'text-slate-800 dark:text-white'}`}>
                    {t.type === 'in' ? '+' : '-'}{t.amount.toLocaleString()}
                  </div>
                  <div className="text-[9px] text-slate-400 flex items-center gap-1 justify-end mt-0.5">
                    <Clock className="w-2.5 h-2.5" /> {t.date}
                  </div>
                </div>
              </div>
            ))
            )}
          </div>
        </div>
      </div>

      {/* Security note */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-2xl p-4 border border-blue-100 dark:border-blue-800 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold text-blue-900 dark:text-blue-300">Secure Payments</p>
          <p className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">
            Always verify the recipient's phone number before sending MoMo. Never share your PIN with anyone. Student Hub Rwanda never asks for your payment credentials.
          </p>
        </div>
      </div>
    </div>
  );
}
