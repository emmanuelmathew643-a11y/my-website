import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, StatCard, Card, CardHeader, DataTable, Badge, Button, useToast, useConfirm } from './components/AdminUI';
import { Crown, DollarSign, Calendar, Clock, Ban, Check, CreditCard, Smartphone, ShieldCheck, Zap, Gift, Users } from 'lucide-react';

export default function AdminPremium() {
  const toast = useToast();
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('subscribers'); // 'subscribers' | 'plans' | 'payments' | 'referrals'
  const [transactions, setTransactions] = useState([]);
  const [referralsData, setReferralsData] = useState({ referrals: [], total: 0, qualifiedCount: 0, totalFreeDays: 0 });

  // Blueprint 11.1 Plans
  const [plans, setPlans] = useState([
    {
      id: 'plan-monthly',
      name: 'Student Monthly Pass',
      price: '5,000 RWF',
      cycle: 'Every 30 days',
      features: [
        'Post accommodation & housing listings',
        'List marketplace products',
        'Post job & internship opportunities',
        'Create student community groups',
        'Delete & manage your own listings anytime'
      ],
      activeUsers: 84,
      status: 'active'
    },
    {
      id: 'plan-yearly',
      name: 'Annual Student VIP Pass',
      price: '$100 USD (Approx. 130,000 RWF)',
      cycle: 'Every 365 days (Save 20%)',
      features: [
        'All Monthly Pass privileges included',
        'Priority placement on housing & store feed',
        'Fast-track consultation desk for banking & immigration',
        'Verified Student Seller badge'
      ],
      activeUsers: 28,
      status: 'active'
    }
  ]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [subsRes, txnRes, refRes] = await Promise.all([
        adminApi.get('/subscriptions'),
        adminApi.get('/transactions'),
        adminApi.get('/referrals')
      ]);
      if (subsRes.data.success) setData(subsRes.data.data);
      if (txnRes.data.success) setTransactions(txnRes.data.data.transactions);
      if (refRes.data.success) setReferralsData(refRes.data.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const handleExtend = async (userId) => {
    try { await adminApi.put(`/subscriptions/${userId}/extend`); fetchData(); toast.success('Subscription extended by 30 days.'); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleCancel = async (userId) => {
    if (!(await confirm({ title: 'Cancel subscription', message: 'Cancel this user\'s premium subscription?', tone: 'danger' }))) return;
    try { await adminApi.put(`/subscriptions/${userId}/cancel`); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const fmtRWF = (n) => `${n.toLocaleString()} RWF`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Subscriptions & Memberships"
          subtitle="Configure pricing tiers, oversee active student subscribers, and verify incoming recurring revenue"
        />
        {/* Blueprint 11: Plans, Subscribers, Payments */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'subscribers' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('subscribers')}
          >
            <Crown className="w-4 h-4 mr-1 text-amber-500" />
            Subscribers ({data?.total || 0})
          </Button>
          <Button
            variant={activeTab === 'plans' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('plans')}
          >
            <Zap className="w-4 h-4 mr-1" />
            Subscription Plans ({plans.length})
          </Button>
          <Button
            variant={activeTab === 'payments' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('payments')}
          >
            <CreditCard className="w-4 h-4 mr-1" />
            Payment History ({transactions.length})
          </Button>
          <Button
            variant={activeTab === 'referrals' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('referrals')}
          >
            <Gift className="w-4 h-4 mr-1 text-pink-500" />
            Referrals &amp; Earn ({referralsData?.total || 0})
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Subscribers" value={data?.total || 0} icon={Crown} color="amber" />
        <StatCard title="Total Premium Revenue" value={fmtRWF(data?.totalRevenue || 0)} icon={DollarSign} color="green" />
        <StatCard title="Monthly Plans (5,000 RWF)" value={data?.monthlyCount || 0} icon={Calendar} color="blue" />
        <StatCard title="Annual Passes ($100 USD)" value={data?.yearlyCount || 0} icon={Calendar} color="purple" />
      </div>

      {/* 11.2 Subscribers Tab */}
      {activeTab === 'subscribers' && (
        <Card>
          <CardHeader title="All Active Subscribers" subtitle={`${data?.total || 0} student accounts with active premium access`} />
          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Student User',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-white text-[10px] font-bold">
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
                header: 'Tier / Cycle',
                render: (r) => (
                  <Badge color={r.subscription?.billing_cycle === 'yearly' ? 'purple' : 'blue'}>
                    {r.subscription?.billing_cycle === 'yearly' ? 'Annual Pass ($100)' : 'Monthly (5,000 RWF)'}
                  </Badge>
                )
              },
              {
                header: 'Payment Channel',
                render: (r) => (
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {r.subscription?.payment_method === 'card' ? (
                      <><CreditCard className="w-3.5 h-3.5 text-blue-600" /> Card (***{r.subscription?.card_last4 || '4242'})</>
                    ) : (
                      <><Smartphone className="w-3.5 h-3.5 text-amber-500" /> MoMo / Airtel</>
                    )}
                  </div>
                )
              },
              {
                header: 'Renewal Date',
                render: (r) => (
                  <div className="flex items-center gap-1 text-xs">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{new Date(r.subscription?.expires_at).toLocaleDateString()}</span>
                  </div>
                )
              },
              {
                header: 'Subscription Actions',
                render: (r) => (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => handleExtend(r.id)} title="Grant +30 Days Free">
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleCancel(r.id)} title="Cancel Premium">
                      <Ban className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                )
              },
            ]}
            data={data?.subscribers || []}
            emptyText="No premium subscribers currently registered."
          />
        </Card>
      )}

      {/* 11.1 Plans Tab */}
      {activeTab === 'plans' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {plans.map((p) => (
            <Card key={p.id}>
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
                    {p.name}
                  </span>
                  <Badge color="green">Active</Badge>
                </div>

                <div>
                  <h3 className="text-2xl font-black text-slate-900 dark:text-white">{p.price}</h3>
                  <p className="text-xs text-slate-500">{p.cycle}</p>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Included Features</p>
                  {p.features.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Active Subscribers:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{p.activeUsers} students</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* 11.3 Payments Tab */}
      {activeTab === 'payments' && (
        <Card>
          <CardHeader title="Subscription Transactions & Receipts" subtitle="Audit logs of MoMo push charges and Card billing" />
          <DataTable
            columns={[
              {
                header: 'Transaction ID',
                render: (t) => <span className="font-mono text-xs font-bold text-blue-600">{t.transactionId}</span>
              },
              { header: 'Subscriber', accessor: 'userName' },
              {
                header: 'Amount Charged',
                render: (t) => (
                  <span className="font-bold text-xs text-slate-900 dark:text-white">
                    {t.currency === 'USD' ? `$${t.amount} USD` : `${t.amount.toLocaleString()} RWF`}
                  </span>
                )
              },
              {
                header: 'Channel',
                render: (t) => <span className="text-xs capitalize font-semibold">{t.paymentMethod}</span>
              },
              {
                header: 'Date',
                render: (t) => <span className="text-xs text-slate-500">{new Date(t.upgraded_at).toLocaleDateString()}</span>
              },
              {
                header: 'Status',
                render: () => <Badge color="green">Settled</Badge>
              }
            ]}
            data={transactions}
            emptyText="No subscription payment records found."
          />
        </Card>
      )}

      {/* 11.4 Referrals Tab */}
      {activeTab === 'referrals' && (
        <Card>
          <CardHeader
            title="Student Referrals &amp; Free Premium Audit"
            subtitle={`${referralsData?.qualifiedCount || 0} qualified referrals · ${referralsData?.totalFreeDays || 0} free Premium days granted`}
          />
          <DataTable
            columns={[
              {
                header: 'Referrer (Earned Reward)',
                render: (r) => (
                  <div>
                    <p className="font-bold text-xs text-slate-900 dark:text-white">{r.referrerName}</p>
                    <p className="text-[10px] text-slate-500">{r.referrerEmail}</p>
                  </div>
                )
              },
              {
                header: 'Referred Student',
                render: (r) => (
                  <div>
                    <p className="font-bold text-xs text-slate-900 dark:text-white">{r.referredName}</p>
                    <p className="text-[10px] text-slate-500">{r.referredEmail}</p>
                  </div>
                )
              },
              {
                header: 'Referral Code',
                render: (r) => <span className="font-mono text-xs font-bold text-blue-600">{r.code}</span>
              },
              {
                header: '3-Milestone Progress',
                render: (r) => {
                  const c = r.criteria || {};
                  return (
                    <div className="space-y-0.5 text-[10px]">
                      <span className={`inline-block mr-1.5 font-semibold ${c.account_created ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {c.account_created ? '✓ Account' : '○ Account'}
                      </span>
                      <span className={`inline-block mr-1.5 font-semibold ${c.used_one_day ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {c.used_one_day ? '✓ 1-Day Active' : '○ 1-Day'}
                      </span>
                      <span className={`inline-block font-semibold ${c.has_referred_another ? 'text-emerald-600' : 'text-purple-600'}`}>
                        {c.has_referred_another ? `✓ Referred (${c.sub_referrals_count})` : '○ Sub-referral'}
                      </span>
                    </div>
                  );
                }
              },
              {
                header: 'Reward Status',
                render: (r) => r.status === 'qualified' ? (
                  <Badge color="green">+{r.reward_days} Days Free</Badge>
                ) : (
                  <Badge color="amber">Pending Criteria</Badge>
                )
              },
              {
                header: 'Date',
                render: (r) => <span className="text-xs text-slate-500">{new Date(r.joined_at).toLocaleDateString()}</span>
              }
            ]}
            data={referralsData?.referrals || []}
            emptyText="No student referral records found."
          />
        </Card>
      )}
    </div>
  );
}
