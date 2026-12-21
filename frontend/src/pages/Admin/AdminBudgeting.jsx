import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, StatCard, useToast, useConfirm } from './components/AdminUI';
import { Wallet, DollarSign, PieChart, Plus, Trash2, ArrowUpRight, ArrowDownRight, Settings } from 'lucide-react';

const DEFAULT_CURRENCIES = [
  { code: 'RWF', symbol: 'FRW', name: 'Rwandan Franc', rate: 1, isDefault: true },
  { code: 'USD', symbol: '$', name: 'US Dollar', rate: 1300, isDefault: false },
  { code: 'EUR', symbol: '€', name: 'Euro', rate: 1420, isDefault: false }
];

const BAR_COLORS = ['bg-blue-600', 'bg-emerald-500', 'bg-purple-600', 'bg-amber-500', 'bg-sky-500', 'bg-rose-500'];

export default function AdminBudgeting() {
  const toast = useToast();
  const confirm = useConfirm();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({
    totalTrackedExpense: 0,
    avgStudentExpense: 0,
    activeBudgeters: 0,
    totalExpenses: 0,
    currency: 'RWF'
  });
  const [currencies, setCurrencies] = useState(DEFAULT_CURRENCIES);

  const [activeTab, setActiveTab] = useState('categories'); // 'categories' | 'currency' | 'analytics'
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🏷️');

  const fetchBudgeting = async () => {
    try {
      const res = await adminApi.get('/budgeting');
      if (res.data.success) {
        setCategories(res.data.data.categories || []);
        setStats({
          totalTrackedExpense: res.data.data.totalTrackedExpense || 0,
          avgStudentExpense: res.data.data.avgStudentExpense || 0,
          activeBudgeters: res.data.data.activeBudgeters || 0,
          totalExpenses: res.data.data.totalExpenses || 0,
          currency: res.data.data.currency || 'RWF'
        });
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load budgeting data.');
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await adminApi.get('/settings');
      const rates = res.data?.data?.currencyRates;
      if (rates && typeof rates === 'object') {
        setCurrencies(DEFAULT_CURRENCIES.map(c => ({ ...c, rate: rates[c.code] ?? c.rate })));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchBudgeting(), fetchSettings()]);
      setLoading(false);
    };
    load();
  }, []);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await adminApi.post('/budgeting/categories', { name: newCatName.trim(), icon: newCatIcon || '🏷️' });
      setNewCatName('');
      setNewCatIcon('🏷️');
      await fetchBudgeting();
      toast.success(`Category "${newCatName.trim()}" added for student expense logging!`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add category.');
    }
  };

  const handleDeleteCategory = async (name) => {
    if (!(await confirm({ title: 'Remove category', message: `Remove the "${name}" expense category?`, tone: 'danger' }))) return;
    try {
      await adminApi.delete(`/budgeting/categories/${encodeURIComponent(name)}`);
      await fetchBudgeting();
      toast.success('Category removed.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove category.');
    }
  };

  const handleUpdateRate = async (code, rate) => {
    const next = currencies.map(c => (c.code === code ? { ...c, rate: Number(rate) } : c));
    setCurrencies(next);
    try {
      const rates = next.reduce((acc, c) => { acc[c.code] = c.rate; return acc; }, {});
      await adminApi.put('/settings', { currencyRates: rates });
      toast.success('Exchange rate updated successfully!');
    } catch (err) {
      toast.error('Failed to update exchange rate.');
    }
  };

  const currency = stats.currency || 'RWF';
  const total = stats.totalTrackedExpense || 0;
  const topCategories = [...categories]
    .filter(c => c.totalAmount > 0)
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 6)
    .map(c => ({ ...c, pct: total ? Math.round((c.totalAmount / total) * 100) : 0 }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Budgeting Management"
          subtitle="Configure student expense categories, currency settings, and examine financial tracking analytics"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'categories' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('categories')}
          >
            Expense Categories
          </Button>
          <Button
            variant={activeTab === 'currency' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('currency')}
          >
            Currency Settings
          </Button>
          <Button
            variant={activeTab === 'analytics' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('analytics')}
          >
            Usage Analytics
          </Button>
        </div>
      </div>

      {/* Top Stat Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Student Expenses Tracked"
          value={`${total.toLocaleString()} ${currency}`}
          icon={Wallet}
          color="blue"
        />
        <StatCard
          title="Average Spend per Active Student"
          value={`${(stats.avgStudentExpense || 0).toLocaleString()} ${currency}`}
          icon={DollarSign}
          color="green"
        />
        <StatCard
          title="Active Students Budgeting"
          value={stats.activeBudgeters || 0}
          icon={PieChart}
          color="purple"
        />
      </div>

      {/* Tab 1: Categories */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader
                title="Active Budget Categories"
                subtitle="Categories available to students when recording expenses or syncing MoMo sms"
              />
              <DataTable
                columns={[
                  {
                    header: 'Category Name',
                    render: (r) => (
                      <div className="flex items-center gap-3">
                        <span className="text-xl p-2 rounded-xl bg-slate-100 dark:bg-slate-800">{r.icon}</span>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{r.name}</p>
                          <p className="text-[10px] text-slate-400">ID: {r.id}</p>
                        </div>
                      </div>
                    )
                  },
                  {
                    header: 'Logged Count',
                    render: (r) => <span className="font-semibold text-xs">{r.count} transactions</span>
                  },
                  {
                    header: 'Total Tracked',
                    render: (r) => (
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {r.totalAmount.toLocaleString()} {currency}
                      </span>
                    )
                  },
                  {
                    header: 'Action',
                    render: (r) => (
                      <Button variant="ghost" size="sm" onClick={() => handleDeleteCategory(r.name)}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    )
                  }
                ]}
                data={categories}
                emptyText="No expense categories yet. Add one to get started."
              />
            </Card>
          </div>

          <div>
            <Card>
              <CardHeader title="Add New Category" subtitle="Create category for student expense log" />
              <form onSubmit={handleAddCategory} className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Category Icon / Emoji
                  </label>
                  <input
                    type="text"
                    value={newCatIcon}
                    onChange={(e) => setNewCatIcon(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-lg text-center text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Category Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g. Gym & Sports"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full">
                  <Plus className="w-4 h-4 mr-1" /> Add Category
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: Currency Settings */}
      {activeTab === 'currency' && (
        <Card>
          <CardHeader
            title="Supported Currencies & Conversion"
            subtitle="Manage base currency (RWF) and conversion rates for international student accounts"
          />
          <div className="p-6 space-y-4 max-w-3xl">
            {currencies.map((curr) => (
              <div
                key={curr.code}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/40 text-blue-600 font-extrabold flex items-center justify-center">
                    {curr.symbol}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900 dark:text-white">{curr.name} ({curr.code})</p>
                      {curr.isDefault && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
                          PRIMARY PLATFORM BASE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">Rate: 1 {curr.code} = {curr.rate} RWF</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    disabled={curr.isDefault}
                    value={curr.rate}
                    onChange={(e) => setCurrencies(prev => prev.map(c => (c.code === curr.code ? { ...c, rate: e.target.value } : c)))}
                    className="w-24 px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-right font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <Button variant="secondary" size="sm" disabled={curr.isDefault} onClick={() => handleUpdateRate(curr.code, curr.rate)}>
                    Update
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tab 3: Usage Analytics */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader title="Top Student Spending Categories" subtitle="Percentage breakdown of logged expenses" />
            <div className="p-6 space-y-3">
              {topCategories.length === 0 ? (
                <p className="text-xs text-slate-400">No expense data recorded yet. Breakdown will appear once students log expenses.</p>
              ) : (
                topCategories.map((item, i) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700 dark:text-slate-300">{item.name}</span>
                      <span className="text-slate-900 dark:text-white font-bold">{item.pct}% · {item.totalAmount.toLocaleString()} {currency}</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div className={`${BAR_COLORS[i % BAR_COLORS.length]} h-full rounded-full`} style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Budgeting Health Insights" subtitle="Automated smart recommendations" />
            <div className="p-6 space-y-3 text-xs">
              {total === 0 ? (
                <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-400">
                  <p className="font-bold">Awaiting data</p>
                  <p className="mt-0.5">Insights will be generated automatically once students begin tracking their budgets and expenses.</p>
                </div>
              ) : (
                <>
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300">
                    <p className="font-bold">Top Spending Category</p>
                    <p className="mt-0.5">{topCategories[0]?.name} leads at {topCategories[0]?.pct}% of all tracked student expenses ({topCategories[0]?.totalAmount.toLocaleString()} {currency}).</p>
                  </div>
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl text-blue-800 dark:text-blue-300">
                    <p className="font-bold">Budgeting Participation</p>
                    <p className="mt-0.5">{stats.activeBudgeters} student{stats.activeBudgeters === 1 ? '' : 's'} actively budget, averaging {stats.avgStudentExpense.toLocaleString()} {currency} across {stats.totalExpenses} logged expense{stats.totalExpenses === 1 ? '' : 's'}.</p>
                  </div>
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-300">
                    <p className="font-bold">Diversification Watch</p>
                    <p className="mt-0.5">{categories.length} expense categor{categories.length === 1 ? 'y is' : 'ies are'} in use. {categories.length <= 2 ? 'Encourage students to log more expense types for richer insights.' : 'Spending is spread across multiple categories.'}</p>
                  </div>
                </>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
