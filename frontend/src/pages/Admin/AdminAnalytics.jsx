import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader } from './components/AdminUI';

export default function AdminAnalytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await adminApi.get('/analytics');
        if (res.data.success) setData(res.data.data);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    fetchData();
  }, []);

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;
  }

  const maxUsers = Math.max(...(data?.userGrowth?.map((x) => x.count) || [1]), 1);
  const maxRev = Math.max(...(data?.revenueGrowth?.map((x) => x.amount) || [1]), 1);

  const donut = (label, value, total, color) => {
    const pct = total > 0 ? (value / total) * 100 : 0;
    return (
      <div className="text-center">
        <div className="relative w-20 h-20 mx-auto">
          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
            <path d="M18 2 a 16 16 0 0 1 0 32 a 16 16 0 0 1 0 -32" fill="none" stroke="#e2e8f0" strokeWidth="3" />
            <path
              d="M18 2 a 16 16 0 0 1 0 32 a 16 16 0 0 1 0 -32"
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeDasharray={`${pct}, 100`}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-xs font-bold">{Math.round(pct)}%</div>
        </div>
        <p className="text-xs font-semibold mt-2">{label}</p>
        <p className="text-[10px] text-slate-500">{value}</p>
      </div>
    );
  };

  return (
    <div>
      <PageHeader title="Analytics & Reports" subtitle="Platform performance and user insights" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader title="User Growth (12 months)" subtitle="New signups per month" />
          <div className="p-5">
            <div className="flex items-end justify-between h-56 gap-1">
              {data?.userGrowth?.map((s, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[9px] font-bold text-slate-600">{s.count}</span>
                  <div className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t" style={{ height: `${(s.count / maxUsers) * 100}%` }} />
                  <span className="text-[8px] text-slate-400">{s.month.slice(5)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Revenue Growth (12 months)" subtitle="Revenue in RWF" />
          <div className="p-5">
            <div className="flex items-end justify-between h-56 gap-1">
              {data?.revenueGrowth?.map((s, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[9px] font-bold text-emerald-600">{s.amount > 0 ? (s.amount / 1000).toFixed(0) + 'k' : '0'}</span>
                  <div className="w-full bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t" style={{ height: `${(s.amount / maxRev) * 100}%` }} />
                  <span className="text-[8px] text-slate-400">{s.month.slice(5)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Subscription Split" />
          <div className="p-8 flex items-center justify-around">
            {donut('Free', data?.subscriptionSplit?.free || 0, (data?.subscriptionSplit?.free || 0) + (data?.subscriptionSplit?.premium || 0), '#94a3b8')}
            {donut('Premium', data?.subscriptionSplit?.premium || 0, (data?.subscriptionSplit?.free || 0) + (data?.subscriptionSplit?.premium || 0), '#f59e0b')}
          </div>
        </Card>

        <Card>
          <CardHeader title="Payment Methods" />
          <div className="p-8 flex items-center justify-around">
            {donut('MoMo', data?.paymentMethodSplit?.momo || 0, (data?.paymentMethodSplit?.momo || 0) + (data?.paymentMethodSplit?.card || 0), '#f59e0b')}
            {donut('Card', data?.paymentMethodSplit?.card || 0, (data?.paymentMethodSplit?.momo || 0) + (data?.paymentMethodSplit?.card || 0), '#3b82f6')}
          </div>
        </Card>

        <Card>
          <CardHeader title="Top Universities" subtitle="Users by institution" />
          <div className="p-5 space-y-3">
            {data?.topUniversities?.map((u, i) => {
              const max = Math.max(...(data?.topUniversities?.map((x) => x.count) || [1]), 1);
              return (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold">{u.name}</span>
                    <span className="text-slate-500">{u.count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full" style={{ width: `${(u.count / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
            {(!data?.topUniversities || data.topUniversities.length === 0) && (
              <p className="text-center text-sm text-slate-400 py-8">No data</p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Content by Type" />
          <div className="p-5 grid grid-cols-2 gap-4">
            {[
              { label: 'Housing', value: data?.contentByType?.housing || 0, color: 'bg-blue-500' },
              { label: 'Products', value: data?.contentByType?.products || 0, color: 'bg-purple-500' },
              { label: 'Communities', value: data?.contentByType?.communities || 0, color: 'bg-cyan-500' },
              { label: 'Opportunities', value: data?.contentByType?.opportunities || 0, color: 'bg-red-500' },
            ].map((c, i) => (
              <div key={i} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 text-center">
                <div className={`w-10 h-10 ${c.color} rounded-lg mx-auto mb-2 flex items-center justify-center`}>
                  <span className="text-white font-bold text-xs">{c.value}</span>
                </div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{c.label}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
