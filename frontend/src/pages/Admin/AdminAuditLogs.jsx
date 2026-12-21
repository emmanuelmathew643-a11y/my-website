import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, Badge, SearchInput, DataTable } from './components/AdminUI';
import { ScrollText, UserPlus, Edit3, Trash2, ShieldCheck, LogIn } from 'lucide-react';

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/audit-logs', { params: { action: search } });
      if (res.data.success) setLogs(res.data.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [search]);

  const actionIcon = (action) => {
    switch (action) {
      case 'CREATE': return <UserPlus className="w-3.5 h-3.5 text-emerald-500" />;
      case 'UPDATE': return <Edit3 className="w-3.5 h-3.5 text-blue-500" />;
      case 'DELETE': return <Trash2 className="w-3.5 h-3.5 text-red-500" />;
      case 'LOGIN': return <LogIn className="w-3.5 h-3.5 text-purple-500" />;
      default: return <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  const actionBadge = (action) => {
    const map = { CREATE: 'green', UPDATE: 'blue', DELETE: 'red', LOGIN: 'purple' };
    return <Badge color={map[action] || 'slate'}>{action}</Badge>;
  };

  return (
    <div>
      <PageHeader title="Audit Logs" subtitle="Track all admin actions and changes" />
      <Card>
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by action (CREATE, UPDATE, DELETE, LOGIN)..." />
        </div>
        <DataTable
          loading={loading}
          columns={[
            { header: 'Action', render: (r) => (
              <div className="flex items-center gap-2">
                {actionIcon(r.action)}
                {actionBadge(r.action)}
              </div>
            ) },
            { header: 'Resource', accessor: 'resource' },
            { header: 'Details', accessor: 'details', render: (r) => <span className="text-slate-600 dark:text-slate-400">{r.details}</span> },
            { header: 'Admin ID', accessor: 'admin_id', render: (r) => <span className="font-mono text-[10px]">{r.admin_id}</span> },
            { header: 'Time', render: (r) => <span className="text-[11px] text-slate-500">{new Date(r.timestamp).toLocaleString()}</span> },
          ]}
          data={logs}
          emptyText="No audit logs found"
        />
      </Card>
    </div>
  );
}
