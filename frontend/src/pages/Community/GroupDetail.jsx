import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { uploadAttachments } from '../../utils/upload';
import { useAuth } from '../../context/AuthContext';
import { usePremium } from '../../hooks/usePremium';
import { useToast, useConfirm } from '../Admin/components/AdminUI';
import ReportModal from '../../components/ReportModal';
import GroupCallPanel from '../../components/GroupCallPanel';
import {
  ArrowLeft,
  Users,
  Send,
  Trash2,
  Check,
  LogOut,
  Flag,
  Lock,
  Clock,
  ShieldCheck,
  UserPlus,
  UserMinus,
  Pencil,
  X,
  Paperclip,
  Image as ImageIcon,
  Film,
  FileText,
  Download,
  PhoneCall,
  Video,
  Loader2,
  CheckCircle2,
  XCircle
} from 'lucide-react';

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function GroupDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { requirePremium, PremiumModal } = usePremium();

  const [group, setGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [joinRequests, setJoinRequests] = useState([]);
  const [joinNote, setJoinNote] = useState('');
  const [joinSubmitting, setJoinSubmitting] = useState(false);

  const [newMessage, setNewMessage] = useState('');
  const [stagedFiles, setStagedFiles] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Edit message state
  const [editingId, setEditingId] = useState(null);
  const [editingContent, setEditingContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Modals & drawers
  const [reportOpen, setReportOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [requestsModalOpen, setRequestsModalOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  // Group Call state
  const [inCallMode, setInCallMode] = useState(null); // null | 'audio' | 'video'

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);

  const fetchGroupDetails = async () => {
    try {
      const res = await api.get(`/community/${id}`);
      if (res.data.success) {
        const d = res.data.data;
        setGroup(d);
        setMessages(d.messages || []);
        setMembers(d.members || []);
        setJoinRequests(d.join_requests || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroupDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Poll messages & group status (only fetches chat when approved member)
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        if (group?.is_member) {
          const [msgRes, grpRes] = await Promise.allSettled([
            api.get(`/community/${id}/messages`),
            api.get(`/community/${id}`),
          ]);
          if (msgRes.status === 'fulfilled' && msgRes.value.data?.success) {
            setMessages(msgRes.value.data.data);
          }
          if (grpRes.status === 'fulfilled' && grpRes.value.data?.success) {
            const d = grpRes.value.data.data;
            setGroup(d);
            setMembers(d.members || []);
            setJoinRequests(d.join_requests || []);
          }
        } else if (group?.join_status === 'pending') {
          const res = await api.get(`/community/${id}`);
          if (res.data?.success) {
            const d = res.data.data;
            setGroup(d);
            if (d.is_member) {
              setMessages(d.messages || []);
              setMembers(d.members || []);
              toast.success('Your join request was approved! Welcome to the group.');
            }
          }
        }
      } catch {
        // quiet poll fail
      }
    }, 4000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, group?.is_member, group?.join_status]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleRequestJoin = async (e) => {
    e.preventDefault();
    setJoinSubmitting(true);
    try {
      const res = await api.post(`/community/${id}/join`, { note: joinNote });
      toast.success(res.data?.data?.message || 'Request sent to the group admin.');
      setJoinNote('');
      await fetchGroupDetails();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not send join request');
    } finally {
      setJoinSubmitting(false);
    }
  };

  const handleCancelJoinRequest = async () => {
    try {
      await api.delete(`/community/${id}/join`);
      toast.info('Join request canceled.');
      await fetchGroupDetails();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to cancel request');
    }
  };

  const handleLeaveGroup = async () => {
    const ok = await confirm({
      title: 'Leave Group',
      message: 'Are you sure you want to leave this group? You will need admin approval to rejoin.',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await api.post(`/community/${id}/leave`);
      toast.info('You left the group.');
      await fetchGroupDetails();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to leave group');
    }
  };

  const handleApproveRequest = async (reqId) => {
    try {
      await api.post(`/community/${id}/requests/${reqId}/approve`);
      toast.success('Member approved and added to the group!');
      await fetchGroupDetails();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to approve member');
    }
  };

  const handleRejectRequest = async (reqId) => {
    try {
      await api.post(`/community/${id}/requests/${reqId}/reject`);
      toast.info('Join request declined.');
      await fetchGroupDetails();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to decline request');
    }
  };

  const handleToggleAdminRole = async (member) => {
    const nextRole = member.role === 'admin' ? 'member' : 'admin';
    try {
      await api.put(`/community/${id}/members/${member.user_id}/role`, { role: nextRole });
      toast.success(`${member.name} is now a group ${nextRole}.`);
      await fetchGroupDetails();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update member role');
    }
  };

  const handleRemoveMember = async (member) => {
    const ok = await confirm({
      title: 'Remove Member',
      message: `Remove ${member.name} from this group?`,
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/community/${id}/members/${member.user_id}`);
      toast.success(`${member.name} removed from the group.`);
      await fetchGroupDetails();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove member');
    }
  };

  const handleFileSelect = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    setStagedFiles((prev) => [...prev, ...picked].slice(0, 6));
    e.target.value = '';
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() && stagedFiles.length === 0) return;

    setSending(true);
    setUploadProgress(0);
    try {
      let attachments = [];
      if (stagedFiles.length > 0) {
        attachments = await uploadAttachments(stagedFiles, (pct) => setUploadProgress(pct));
      }

      const res = await api.post(`/community/${id}/messages`, {
        content: newMessage.trim(),
        attachments,
      });
      if (res.data.success) {
        setMessages((prev) => [...prev, res.data.data]);
        setNewMessage('');
        setStagedFiles([]);
        setUploadProgress(0);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const startEditingMessage = (m) => {
    setEditingId(m.id);
    setEditingContent(m.content || '');
  };

  const handleSaveEditMessage = async (messageId) => {
    setSavingEdit(true);
    try {
      const res = await api.put(`/community/${id}/messages/${messageId}`, {
        content: editingContent,
      });
      if (res.data.success) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? res.data.data : m)));
        setEditingId(null);
        setEditingContent('');
        toast.success('Message updated.');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to edit message');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    const ok = await confirm({
      title: 'Delete Message',
      message: 'Delete this message from the chat?',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/community/${id}/messages/${messageId}`);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete message');
    }
  };

  const handleDeleteGroup = () => {
    requirePremium(async () => {
      if (await confirm({ title: 'Delete community', message: 'Delete this community? All messages will be permanently lost.', tone: 'danger' })) {
        try {
          await api.delete(`/community/${id}`);
          toast.success('Community deleted.');
          navigate('/community');
        } catch (err) {
          toast.error(err.response?.data?.error || 'Failed to delete community');
        }
      }
    });
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading community group...</div>;
  }

  if (!group) {
    return <div className="p-12 text-center">Community not found.</div>;
  }

  const isCreator = user?.id === group.creator_id;
  const isAdmin = Boolean(group.is_admin);
  const isMember = Boolean(group.is_member);

  return (
    <>
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => navigate('/community')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Groups</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {isMember && (
              <button
                onClick={() => setMembersModalOpen(true)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition"
              >
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span>Members ({members.length || group.member_count})</span>
              </button>
            )}

            {isAdmin && (
              <button
                onClick={() => setRequestsModalOpen(true)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 border transition ${
                  joinRequests.length > 0
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Requests ({joinRequests.length})</span>
              </button>
            )}

            {!isCreator && (
              <button
                onClick={() => setReportOpen(true)}
                className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-rose-600 bg-white dark:bg-slate-800 rounded-lg flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Report</span>
              </button>
            )}

            {isCreator && (
              <button
                onClick={handleDeleteGroup}
                className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg flex items-center gap-1.5 transition-colors border border-red-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Group</span>
              </button>
            )}
          </div>
        </div>

        {/* Group Info Header */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-extrabold flex items-center justify-center text-xl shadow-md shrink-0">
              {group.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">{group.name}</h1>
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-purple-100 dark:bg-purple-950/40 text-purple-600 rounded-md">
                  {group.category}
                </span>
                {isAdmin && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 rounded-md">
                    <ShieldCheck className="w-3 h-3" /> Group Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-xl">{group.description}</p>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-2">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {group.member_count} {group.member_count === 1 ? 'member' : 'members'}
                </span>
                <span>•</span>
                <span>Admin: <strong className="text-slate-600 dark:text-slate-300">{group.admin_name || 'Creator'}</strong></span>
              </div>
            </div>
          </div>

          {isMember && (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
              <button
                type="button"
                onClick={() => setInCallMode('audio')}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Audio Call</span>
              </button>
              <button
                type="button"
                onClick={() => setInCallMode('video')}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Video Call</span>
              </button>
              {!isCreator && (
                <button
                  onClick={handleLeaveGroup}
                  className="col-span-2 sm:col-span-1 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Leave</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Admin quick notification banner when join requests are pending */}
        {isAdmin && joinRequests.length > 0 && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {joinRequests.length} student{joinRequests.length === 1 ? '' : 's'} waiting for your confirmation to join
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Review and approve or decline pending join requests.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRequestsModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold shrink-0 transition"
            >
              Review Requests ({joinRequests.length})
            </button>
          </div>
        )}

        {/* Active Call Banner (when a call is ongoing and user isn't inside the call panel yet) */}
        {isMember && !inCallMode && group.active_call && (
          <div className="rounded-2xl bg-emerald-600 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-white animate-ping shrink-0" />
              <div>
                <p className="text-xs font-extrabold">
                  Group {group.active_call.mode === 'video' ? 'Video' : 'Audio'} Call in Progress
                </p>
                <p className="text-[11px] text-emerald-100">
                  Started by {group.active_call.started_by_name} • {(group.active_call.participants || []).length} in call
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInCallMode(group.active_call.mode || 'audio')}
              className="px-4 py-2 rounded-xl bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Join Call</span>
            </button>
          </div>
        )}

        {/* Active Live Group Call Panel */}
        {isMember && inCallMode && (
          <GroupCallPanel
            communityId={id}
            currentUser={user}
            initialMode={inCallMode}
            isAdmin={isAdmin}
            onCallEnded={() => {
              setInCallMode(null);
              fetchGroupDetails();
            }}
          />
        )}

        {/* Non-Member Locked Chat Gate */}
        {!isMember ? (
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm p-8 sm:p-12 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
              {group.join_status === 'pending' ? <Clock className="w-8 h-8 text-amber-500" /> : <Lock className="w-8 h-8" />}
            </div>

            {group.join_status === 'pending' ? (
              <div className="max-w-md mx-auto space-y-3">
                <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 text-[11px] font-bold">
                  Awaiting Admin Confirmation
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Your join request is pending
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Only approved members can view the group chat, shared files, and member list. Once <strong>{group.admin_name || 'the group admin'}</strong> confirms your request, the chat will unlock automatically.
                </p>
                <button
                  type="button"
                  onClick={handleCancelJoinRequest}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                >
                  Cancel Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestJoin} className="max-w-md mx-auto space-y-4">
                <div className="space-y-2">
                  {group.join_status === 'rejected' && (
                    <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                      Previous request was declined
                    </span>
                  )}
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    Private Group Chat — Admin Approval Required
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    You cannot view messages or members until you join this group and receive confirmation from the group admin.
                  </p>
                </div>

                <textarea
                  rows={2}
                  value={joinNote}
                  onChange={(e) => setJoinNote(e.target.value)}
                  placeholder="Optional note to the group admin (e.g. your course, year, or reason to join)..."
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
                />

                <button
                  type="submit"
                  disabled={joinSubmitting}
                  className="w-full py-3 px-5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/25 transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {joinSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  <span>{joinSubmitting ? 'Sending Request…' : 'Request to Join Group'}</span>
                </button>
              </form>
            )}
          </div>
        ) : (
          /* Approved Member Chat Box */
          <div className="bg-white dark:bg-slate-800 rounded-2xl sm:rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col h-[calc(100dvh-280px)] min-h-[380px] sm:h-[560px] overflow-hidden">
            {/* Chat Feed */}
            <div className="flex-1 p-3.5 sm:p-6 overflow-y-auto space-y-3.5 sm:space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs text-center">
                  <Users className="w-12 h-12 text-slate-300 mb-2" />
                  <p>No messages in this group yet.</p>
                  <p className="text-[11px] text-slate-500">Say hello, share a photo, video, or study file!</p>
                </div>
              ) : (
                messages.map((m) => {
                  if (m.type === 'system') {
                    return (
                      <div key={m.id} className="flex justify-center">
                        <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-900/60 text-[11px] text-slate-500 dark:text-slate-400">
                          {m.content}
                        </span>
                      </div>
                    );
                  }

                  const isMe = m.user_id === user?.id;
                  const canDelete = isMe || isAdmin;
                  const attachments = Array.isArray(m.attachments) ? m.attachments : [];
                  const isEditing = editingId === m.id;

                  return (
                    <div key={m.id} className={`flex flex-col group ${isMe ? 'items-end' : 'items-start'}`}>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 mb-1 px-1">
                        <span>
                          {isMe ? 'You' : m.sender_name || 'Student'} • {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {m.edited && <span className="italic text-slate-400">(edited)</span>}
                        {!isEditing && (isMe || canDelete) && (
                          <span className="inline-flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            {isMe && (
                              <button
                                type="button"
                                onClick={() => startEditingMessage(m)}
                                className="p-0.5 hover:text-blue-600"
                                title="Edit message"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(m.id)}
                                className="p-0.5 hover:text-rose-600"
                                title="Delete message"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </span>
                        )}
                      </div>

                      <div
                        className={`max-w-[85%] sm:max-w-md px-3.5 sm:px-4 py-2.5 rounded-2xl text-xs leading-relaxed space-y-2 ${
                          isMe
                            ? 'bg-blue-600 text-white rounded-br-none shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-none'
                        }`}
                      >
                        {/* Attachments rendering */}
                        {attachments.length > 0 && (
                          <div className="space-y-2">
                            {attachments.map((att, idx) => {
                              if (att.kind === 'image') {
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setLightboxImage(att.url)}
                                    className="block rounded-xl overflow-hidden border border-black/10 max-w-xs"
                                  >
                                    <img src={att.url} alt={att.name} className="max-h-60 w-full object-cover" />
                                  </button>
                                );
                              }
                              if (att.kind === 'video') {
                                return (
                                  <video
                                    key={idx}
                                    src={att.url}
                                    controls
                                    className="rounded-xl max-h-60 w-full bg-black"
                                  />
                                );
                              }
                              if (att.kind === 'audio') {
                                return (
                                  <audio key={idx} src={att.url} controls className="w-full max-w-xs" />
                                );
                              }
                              return (
                                <a
                                  key={idx}
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={att.name}
                                  className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border transition ${
                                    isMe
                                      ? 'bg-blue-700/60 border-blue-400/40 text-white hover:bg-blue-700'
                                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 text-slate-800 dark:text-white hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FileText className="w-4 h-4 shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-bold truncate">{att.name}</p>
                                      {att.size > 0 && (
                                        <p className={`text-[10px] ${isMe ? 'text-blue-200' : 'text-slate-400'}`}>
                                          {formatBytes(att.size)}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <Download className="w-3.5 h-3.5 shrink-0" />
                                </a>
                              );
                            })}
                          </div>
                        )}

                        {/* Message body or inline edit input */}
                        {isEditing ? (
                          <div className="space-y-2 min-w-0 w-full sm:min-w-[240px]">
                            <input
                              type="text"
                              value={editingContent}
                              onChange={(e) => setEditingContent(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveEditMessage(m.id);
                                } else if (e.key === 'Escape') {
                                  setEditingId(null);
                                }
                              }}
                              autoFocus
                              className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white text-slate-900 border border-blue-300 focus:outline-none"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-2 py-1 rounded-md bg-black/20 text-[10px] font-semibold hover:bg-black/30"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => handleSaveEditMessage(m.id)}
                                className="px-2.5 py-1 rounded-md bg-white text-blue-700 text-[10px] font-bold hover:bg-blue-50"
                              >
                                {savingEdit ? 'Saving…' : 'Save'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Staged Attachments Bar */}
            {stagedFiles.length > 0 && (
              <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                {stagedFiles.map((file, idx) => {
                  const isImg = file.type?.startsWith('image/');
                  const isVid = file.type?.startsWith('video/');
                  return (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {isImg ? <ImageIcon className="w-3.5 h-3.5 text-blue-600" /> : isVid ? <Film className="w-3.5 h-3.5 text-purple-600" /> : <FileText className="w-3.5 h-3.5 text-emerald-600" />}
                      <span className="max-w-[140px] truncate">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setStagedFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
                {sending && uploadProgress > 0 && (
                  <span className="text-[11px] font-bold text-blue-600 ml-auto">
                    Uploading {uploadProgress}%…
                  </span>
                )}
              </div>
            )}

            {/* Message Input Bar */}
            <div className="p-2.5 sm:p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-700">
              <form onSubmit={handleSendMessage} className="flex items-center gap-1.5 sm:gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:border-blue-400 transition shrink-0"
                  title="Attach picture, video, or file"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Write a message or attach file..."
                  className="flex-1 min-w-0 px-3 sm:px-4 py-2.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={sending || (!newMessage.trim() && stagedFiles.length === 0)}
                  className="px-3.5 sm:px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span className="hidden xs:inline sm:inline">{sending ? 'Sending' : 'Send'}</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {PremiumModal}
      </div>

      {/* Group Members Modal */}
      {membersModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col border border-slate-100 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Group Members ({members.length})</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Everyone approved in {group.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMembersModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60">
              {members.map((m) => (
                <div key={m.user_id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                      {m.avatar ? (
                        <img src={m.avatar} alt={m.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{(m.name || 'ST').slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {m.name}{m.user_id === user?.id ? ' (You)' : ''}
                        </span>
                        {m.role === 'admin' && (
                          <span className="px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[9px] font-bold uppercase">
                            {m.is_creator ? 'Creator • Admin' : 'Admin'}
                          </span>
                        )}
                        {m.verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" title="Verified member" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {[m.university, m.program].filter(Boolean).join(' • ') || 'Student member'}
                      </p>
                    </div>
                  </div>

                  {isAdmin && !m.is_creator && m.user_id !== user?.id && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isCreator && (
                        <button
                          type="button"
                          onClick={() => handleToggleAdminRole(m)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-blue-50 text-[10px] font-bold text-slate-700 dark:text-slate-200 transition"
                        >
                          {m.role === 'admin' ? 'Demote' : 'Make Admin'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Remove member"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Admin Join Requests Modal */}
      {requestsModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col border border-slate-100 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-500" />
                  <span>Pending Join Requests ({joinRequests.length})</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Confirm who can enter the group chat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {joinRequests.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No pending join requests right now.
                </div>
              ) : (
                joinRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                        {req.avatar ? (
                          <img src={req.avatar} alt={req.name} className="w-full h-full object-cover" />
                        ) : (
                          <span>{(req.name || 'ST').slice(0, 2).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{req.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {[req.university, req.program].filter(Boolean).join(' • ') || 'Student'}
                        </p>
                        {req.note && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 italic">
                            &ldquo;{req.note}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRejectRequest(req.id)}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveRequest(req.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-size Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Chat attachment"
            className="max-w-full max-h-[88vh] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        itemId={id}
        itemType="community"
        itemTitle={group.name}
      />
    </>
  );
}
