import React, { useEffect, useState } from 'react';
import adminApi from '../../utils/adminApi';
import { PageHeader, Card, CardHeader, DataTable, Badge, Button, SearchInput, useToast, useConfirm } from './components/AdminUI';
import { UsersRound, Trash2, CheckCircle, Ban, Users, MessageSquare, ShieldAlert, Flag, MessageCircle } from 'lucide-react';

export default function AdminCommunities() {
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('groups'); // 'groups' | 'posts' | 'comments' | 'moderation'

  // Community content (loaded from backend)
  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [flagged, setFlagged] = useState([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/communities', { params: { search } });
      if (res.data.success) setItems(res.data.data.communities);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchContent = async () => {
    try {
      const res = await adminApi.get('/community-content', { params: { search } });
      if (res.data.success) {
        const d = res.data.data;
        setPosts(d.posts || []);
        setComments(d.comments || []);
        setFlagged(d.flagged || []);
      }
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchData(); }, [search]);
  useEffect(() => { fetchContent(); }, [search]);

  const handleStatus = async (id, s) => {
    try { await adminApi.put(`/communities/${id}/status`, { status: s }); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDelete = async (id) => {
    if (!(await confirm({ title: 'Delete community', message: 'Delete this community? All messages and members will be removed.', tone: 'danger' }))) return;
    try { await adminApi.delete(`/communities/${id}`); fetchData(); }
    catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDeleteMessage = async (id) => {
    try {
      await adminApi.delete(`/community-messages/${id}`);
      await fetchContent();
      toast.success('Message deleted.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDismissFlag = async (id) => {
    try {
      await adminApi.put(`/reports/${id}/status`, { status: 'resolved' });
      await fetchContent();
      toast.success('Item approved and unflagged.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  const handleDeleteFlag = async (id) => {
    try {
      await adminApi.put(`/reports/${id}/status`, { status: 'resolved', action_note: 'Content taken down, poster warned' });
      await fetchContent();
      toast.success('Item permanently taken down.');
    } catch (err) { toast.error(err.response?.data?.error || err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Community Management"
          subtitle="Moderate student groups, posts, comment threads, and flagged community discussions"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'groups' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('groups')}
          >
            <UsersRound className="w-4 h-4 mr-1" /> Groups ({items.length})
          </Button>
          <Button
            variant={activeTab === 'posts' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('posts')}
          >
            <MessageSquare className="w-4 h-4 mr-1" /> Posts ({posts.length})
          </Button>
          <Button
            variant={activeTab === 'comments' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('comments')}
          >
            <MessageCircle className="w-4 h-4 mr-1" /> Comments ({comments.length})
          </Button>
          <Button
            variant={activeTab === 'moderation' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('moderation')}
          >
            <ShieldAlert className="w-4 h-4 mr-1 text-red-500" /> Moderation Queue ({flagged.length})
          </Button>
        </div>
      </div>

      {/* 6.3 Groups Tab */}
      {activeTab === 'groups' && (
        <Card>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <SearchInput value={search} onChange={setSearch} placeholder="Search student communities..." />
          </div>
          <DataTable
            loading={loading}
            columns={[
              {
                header: 'Community Group',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/40 flex items-center justify-center shrink-0">
                      <UsersRound className="w-4 h-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{r.name}</p>
                      <p className="text-[10px] text-slate-500">Created by {r.creatorName}</p>
                    </div>
                  </div>
                )
              },
              { header: 'Category', accessor: 'category' },
              {
                header: 'Members',
                render: (r) => (
                  <span className="flex items-center gap-1 font-semibold text-xs text-slate-700 dark:text-slate-300">
                    <Users className="w-3.5 h-3.5 text-blue-600" />{r.memberCount || 0} students
                  </span>
                )
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge color={r.status === 'active' || !r.status ? 'green' : r.status === 'pending' ? 'amber' : 'red'}>
                    {r.status || 'active'}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'active')} title="Activate">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleStatus(r.id, 'suspended')} title="Suspend">
                      <Ban className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(r.id)} title="Delete">
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                )
              },
            ]}
            data={items}
            emptyText="No communities found."
          />
        </Card>
      )}

      {/* 6.1 Posts Tab */}
      {activeTab === 'posts' && (
        <Card>
          <CardHeader title="Student Community Posts" subtitle="All timeline submissions across student hub groups" />
          <DataTable
            columns={[
              {
                header: 'Post Content',
                render: (p) => (
                  <div className="max-w-md">
                    <span className="text-[10px] font-bold text-blue-600 uppercase">{p.groupName}</span>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{p.content}</p>
                    <p className="text-[10px] text-slate-400 mt-1">By: {p.author} • {p.date}</p>
                  </div>
                )
              },
              {
                header: 'Community / Date',
                render: (p) => (
                  <div className="text-xs space-y-0.5">
                    <span className="block text-slate-600 dark:text-slate-300 font-semibold">{p.groupName}</span>
                    <span className="text-[10px] text-slate-400">{p.date}</span>
                  </div>
                )
              },
              {
                header: 'Actions',
                render: (p) => (
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteMessage(p.id)}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                )
              }
            ]}
            data={posts}
            emptyText="No community posts found."
          />
        </Card>
      )}

      {/* 6.2 Comments Tab */}
      {activeTab === 'comments' && (
        <Card>
          <CardHeader title="Community Discussion Comments" subtitle="Student replies and threads" />
          <DataTable
            columns={[
              {
                header: 'Comment',
                render: (c) => (
                  <div>
                    <span className="text-[10px] text-slate-400">On: "{c.postTitle}"</span>
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 mt-0.5">{c.content}</p>
                    <p className="text-[10px] text-slate-500 mt-1">Author: {c.author} • {c.date}</p>
                  </div>
                )
              },
              {
                header: 'Actions',
                render: (c) => (
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteMessage(c.id)}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                )
              }
            ]}
            data={comments}
            emptyText="No community comments found."
          />
        </Card>
      )}

      {/* 6.4 Moderation Tab */}
      {activeTab === 'moderation' && (
        <Card>
          <CardHeader
            title="Moderation & Safety Queue"
            subtitle="Posts and discussions flagged by AI filters or peer reports"
          />
          <DataTable
            columns={[
              {
                header: 'Flagged Item',
                render: (m) => (
                  <div>
                    <span className="text-[10px] font-bold uppercase text-red-600">{m.type} in {m.group}</span>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">"{m.content}"</p>
                    <p className="text-[10px] text-slate-400">Poster: {m.author} ({m.date})</p>
                  </div>
                )
              },
              {
                header: 'Violation Reason',
                render: (m) => (
                  <div className="text-xs">
                    <span className="font-bold text-red-600">{m.flagReason}</span>
                    <p className="text-[10px] text-slate-400">Detector: {m.flaggedBy}</p>
                  </div>
                )
              },
              {
                header: 'Resolution',
                render: (m) => (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => handleDismissFlag(m.id)}>
                      Dismiss
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleDeleteFlag(m.id)}>
                      Delete & Ban Poster
                    </Button>
                  </div>
                )
              }
            ]}
            data={flagged}
            emptyText="Moderation queue is clean. No flagged community content."
          />
        </Card>
      )}
    </div>
  );
}
