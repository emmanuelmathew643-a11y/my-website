import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, StatCard, Card, CardHeader, Badge, DataTable, Button } from './components/AdminUI';
import { Users, Crown, Home, ShoppingBag, Briefcase, UsersRound, TrendingUp, DollarSign, Clock, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TASK_TONES = {
  red: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400',
  purple: 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400',
  cyan: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400',
};

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [taskData, setTaskData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await adminApi.get('/stats');
        if (res.data.success) setStats(res.data.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const res = await adminApi.get('/overview-tasks');
        if (res.data.success) setTaskData(res.data.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchTasks();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const fmtRWF = (n) => `${n.toLocaleString()} RWF`;

  const tasks = Array.isArray(taskData?.tasks) ? taskData.tasks : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Overview"
        subtitle="Platform Statistics, Activity Charts, Pending Tasks, and Live Student Feed"
      />

      {/* 1.1 Platform Statistics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Students & Users" value={stats?.totalUsers || 0} icon={Users} color="blue" />
        <StatCard title="Premium Subscribers" value={stats?.premiumUsers || 0} icon={Crown} color="amber" />
        <StatCard title="Total Platform Revenue" value={fmtRWF(stats?.totalRevenue || 0)} icon={DollarSign} color="green" />
        <StatCard title="Housing Listings" value={stats?.totalHouses || 0} icon={Home} color="cyan" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Marketplace Products" value={stats?.totalProducts || 0} icon={ShoppingBag} color="purple" />
        <StatCard title="Opportunities Posted" value={stats?.totalOpportunities || 0} icon={Briefcase} color="red" />
        <StatCard title="Student Communities" value={stats?.totalCommunities || 0} icon={UsersRound} color="blue" />
        <StatCard title="Student Applications" value={stats?.totalApplications || 0} icon={TrendingUp} color="green" />
      </div>

      {/* 1.3 Pending Tasks Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {tasks.length > 0 ? (
          tasks.map((task) => (
            <div
              key={task.id}
              onClick={() => task.link && navigate(task.link)}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-blue-400 transition cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                    TASK_TONES[task.tone] || TASK_TONES.blue
                  }`}>
                    {task.tone === 'red' || task.tone === 'amber' ? 'Requires Action' : 'Pending'}
                  </span>
                  <span className="text-lg font-black text-slate-900 dark:text-white">{task.count}</span>
                </div>
                <h4 className="font-bold text-xs text-slate-800 dark:text-slate-100 mt-2">{task.label}</h4>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-blue-600">
                <span>Review now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full p-8 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center">
            <CheckCircle className="w-6 h-6 mx-auto text-emerald-500" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 mt-2">All caught up — no pending tasks</p>
          </div>
        )}
      </div>

      {/* 1.2 Activity Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Student Growth Chart" subtitle="New accounts registered over last 6 months" />
          <div className="p-5">
            {stats?.monthlySignups && stats.monthlySignups.length > 0 ? (
              <div className="flex items-end justify-between h-48 gap-3">
                {stats.monthlySignups.map((s, i) => {
                  const max = Math.max(...stats.monthlySignups.map((x) => x.count), 1);
                  const height = (s.count / max) * 100;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{s.count}</span>
                      <div
                        className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-lg transition-all"
                        style={{ height: `${Math.max(height, 6)}%` }}
                      />
                      <span className="text-[9px] text-slate-400 font-semibold">{s.month.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-center text-sm text-slate-400 py-12">No signup activity</p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="MoMo & Card Revenue Inflow" subtitle="Monthly subscription revenue in RWF" />
          <div className="p-5">
            {stats?.revenueByMonth && stats.revenueByMonth.length > 0 ? (
              <div className="flex items-end justify-between h-48 gap-3">
                {stats.revenueByMonth.map((s, i) => {
                  const max = Math.max(...stats.revenueByMonth.map((x) => x.amount), 1);
                  const height = (s.amount / max) * 100;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                      <span className="text-[10px] font-bold text-emerald-600">
                        {s.amount > 0 ? (s.amount / 1000).toFixed(0) + 'k' : '0'}
                      </span>
                      <div
                        className="w-full bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-lg transition-all"
                        style={{ height: `${Math.max(height, 6)}%` }}
                      />
                      <span className="text-[9px] text-slate-400 font-semibold">{s.month.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-center text-sm text-slate-400 py-12">No transaction data</p>
            )}
          </div>
        </Card>
      </div>

      {/* 1.4 Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Recent User Registrations" subtitle="Newly enrolled student profiles" />
          <DataTable
            columns={[
              {
                header: 'User',
                render: (r) => (
                  <div>
                    <p className="font-bold text-xs text-slate-900 dark:text-white">{r.name}</p>
                    <p className="text-[10px] text-slate-500">{r.email}</p>
                  </div>
                )
              },
              { header: 'University', accessor: 'university' },
              {
                header: 'Plan',
                render: (r) => (
                  <Badge color={r.subscription?.plan === 'premium' ? 'amber' : 'slate'}>
                    {r.subscription?.plan === 'premium' ? 'Premium 🌟' : 'Free'}
                  </Badge>
                )
              },
            ]}
            data={stats?.recentUsers || []}
            emptyText="No recent registrations."
          />
        </Card>

        <Card>
          <CardHeader title="Recent Housing & Accommodations" subtitle="Newly listed rooms and apartments" />
          <DataTable
            columns={[
              {
                header: 'Listing',
                render: (r) => (
                  <div>
                    <p className="font-bold text-xs text-slate-900 dark:text-white">{r.title}</p>
                    <p className="text-[10px] text-slate-500">{r.location}</p>
                  </div>
                )
              },
              {
                header: 'Price / Mo',
                render: (r) => <span className="font-bold text-xs">{Number(r.price || 0).toLocaleString()} RWF</span>
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={r.status === 'available' ? 'green' : 'amber'}>
                    {r.status || 'available'}
                  </Badge>
                )
              }
            ]}
            data={stats?.recentHouses || []}
            emptyText="No recent housing listings."
          />
        </Card>
      </div>
    </div>
  );
}
