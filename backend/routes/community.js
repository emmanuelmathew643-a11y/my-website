const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, optionalAuth, premiumMiddleware } = require('../middleware/auth');

const router = express.Router();

function ensureCommunityArrays(store) {
  if (!Array.isArray(store.communities)) store.communities = [];
  if (!Array.isArray(store.community_members)) store.community_members = [];
  if (!Array.isArray(store.community_join_requests)) store.community_join_requests = [];
  if (!Array.isArray(store.community_calls)) store.community_calls = [];
  if (!Array.isArray(store.messages)) store.messages = [];
}

function isGroupMember(store, communityId, userId) {
  if (!userId) return false;
  return store.community_members.some(
    (cm) => cm.community_id === communityId && cm.user_id === userId
  );
}

function isGroupAdmin(store, community, userId) {
  if (!userId || !community) return false;
  if (community.creator_id === userId) return true;
  return store.community_members.some(
    (cm) => cm.community_id === community.id && cm.user_id === userId && cm.role === 'admin'
  );
}

function getJoinStatus(store, communityId, userId) {
  if (!userId) return 'none';
  if (isGroupMember(store, communityId, userId)) return 'member';
  const latestReq = store.community_join_requests
    .filter((r) => r.community_id === communityId && r.user_id === userId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
  if (!latestReq) return 'none';
  return latestReq.status || 'pending';
}

function formatMessage(store, m) {
  const sender = store.users.find((u) => u.id === m.user_id);
  return {
    ...m,
    attachments: Array.isArray(m.attachments) ? m.attachments : [],
    sender_name: sender ? sender.name : 'Student',
    sender_avatar: sender ? sender.avatar : '',
    sender_university: sender ? sender.university : '',
  };
}

function formatMember(store, community, cm) {
  const u = store.users.find((x) => x.id === cm.user_id);
  const role = community.creator_id === cm.user_id ? 'admin' : (cm.role || 'member');
  return {
    ...cm,
    role,
    is_creator: community.creator_id === cm.user_id,
    name: u ? u.name : 'Student',
    avatar: u ? u.avatar : '',
    university: u ? u.university : '',
    program: u ? u.program : '',
    verified: Boolean(u?.verification?.type),
    verification_type: u?.verification?.type || null,
  };
}

function getActiveCall(store, communityId) {
  const call = (store.community_calls || []).find(
    (c) => c.community_id === communityId && c.status === 'active'
  );
  if (!call) return null;
  // Prune stale participants (no heartbeat in > 45s)
  const cutoff = Date.now() - 45 * 1000;
  const activeParticipants = (call.participants || []).filter(
    (p) => !p.last_seen || new Date(p.last_seen).getTime() >= cutoff
  );
  if (activeParticipants.length !== (call.participants || []).length) {
    call.participants = activeParticipants;
    if (activeParticipants.length === 0) {
      call.status = 'ended';
      call.ended_at = new Date().toISOString();
      db.save();
      return null;
    }
    db.save();
  }
  return {
    ...call,
    signals: undefined,
  };
}

// List communities
router.get('/', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const { search, category } = req.query;

    let communities = store.communities.map((c) => {
      const memberCount = store.community_members.filter((cm) => cm.community_id === c.id).length;
      const isMember = req.user ? isGroupMember(store, c.id, req.user.id) : false;
      const isAdmin = req.user ? isGroupAdmin(store, c, req.user.id) : false;
      const joinStatus = req.user ? getJoinStatus(store, c.id, req.user.id) : 'none';
      const pendingRequestsCount = isAdmin
        ? store.community_join_requests.filter((r) => r.community_id === c.id && r.status === 'pending').length
        : 0;
      const activeCall = getActiveCall(store, c.id);
      return {
        ...c,
        member_count: memberCount || c.member_count || 0,
        is_member: isMember,
        is_admin: isAdmin,
        join_status: joinStatus,
        pending_requests_count: pendingRequestsCount,
        has_active_call: Boolean(activeCall),
      };
    });

    if (search) {
      const s = search.toLowerCase();
      communities = communities.filter(
        (c) => (c.name || '').toLowerCase().includes(s) || (c.description || '').toLowerCase().includes(s)
      );
    }
    if (category && category !== 'All') {
      communities = communities.filter((c) => (c.category || '').toLowerCase() === category.toLowerCase());
    }

    res.json({ success: true, data: communities });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get community details
// Strict chat privacy: only approved members can see messages or the full members list.
router.get('/:id', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });

    const userId = req.user?.id || null;
    const isMember = isGroupMember(store, community.id, userId);
    const isAdmin = isGroupAdmin(store, community, userId);
    const joinStatus = getJoinStatus(store, community.id, userId);
    const allMembers = store.community_members.filter((cm) => cm.community_id === community.id);
    const creator = store.users.find((u) => u.id === community.creator_id);

    const members = isMember
      ? allMembers.map((cm) => formatMember(store, community, cm))
      : [];

    const messages = isMember
      ? store.messages
          .filter((m) => m.community_id === community.id)
          .map((m) => formatMessage(store, m))
      : [];

    const joinRequests = isAdmin
      ? store.community_join_requests
          .filter((r) => r.community_id === community.id && r.status === 'pending')
          .map((r) => {
            const applicant = store.users.find((u) => u.id === r.user_id);
            return {
              ...r,
              name: applicant ? applicant.name : 'Student',
              avatar: applicant ? applicant.avatar : '',
              university: applicant ? applicant.university : '',
              program: applicant ? applicant.program : '',
            };
          })
      : [];

    const activeCall = isMember ? getActiveCall(store, community.id) : null;

    res.json({
      success: true,
      data: {
        ...community,
        admin_name: creator ? creator.name : 'Group Admin',
        member_count: allMembers.length,
        members,
        messages,
        join_requests: joinRequests,
        is_member: isMember,
        is_admin: isAdmin,
        join_status: joinStatus,
        active_call: activeCall,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create community (Premium only) — creator automatically becomes group admin
router.post('/', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const { name, description, category } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, error: 'Group name is required' });
    }
    const store = db.getStore();
    ensureCommunityArrays(store);

    const newComm = {
      id: uuidv4(),
      name: String(name).trim(),
      description: description || '',
      category: category || 'General',
      image: '',
      creator_id: req.user.id,
      member_count: 1,
      require_approval: true,
      created_at: new Date().toISOString(),
    };
    store.communities.unshift(newComm);
    store.community_members.push({
      id: uuidv4(),
      community_id: newComm.id,
      user_id: req.user.id,
      role: 'admin',
      joined_at: new Date().toISOString(),
    });
    db.save();

    res.json({ success: true, data: newComm });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Request to join community (requires confirmation from group admin)
router.post('/:id/join', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const commIndex = store.communities.findIndex((c) => c.id === req.params.id);
    if (commIndex === -1) return res.status(404).json({ success: false, error: 'Community not found' });

    if (isGroupMember(store, req.params.id, req.user.id)) {
      return res.status(400).json({ success: false, error: 'You are already a member of this group.' });
    }

    const existingPending = store.community_join_requests.find(
      (r) => r.community_id === req.params.id && r.user_id === req.user.id && r.status === 'pending'
    );
    if (existingPending) {
      return res.json({
        success: true,
        data: {
          status: 'pending',
          request: existingPending,
          message: 'Your join request is already pending admin confirmation.',
        },
      });
    }

    // Remove any older rejected request so the user can re-apply cleanly
    store.community_join_requests = store.community_join_requests.filter(
      (r) => !(r.community_id === req.params.id && r.user_id === req.user.id && r.status === 'rejected')
    );

    const request = {
      id: uuidv4(),
      community_id: req.params.id,
      user_id: req.user.id,
      note: typeof req.body?.note === 'string' ? req.body.note.slice(0, 300) : '',
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    store.community_join_requests.unshift(request);
    db.save();

    res.json({
      success: true,
      data: {
        status: 'pending',
        request,
        message: 'Join request sent. Wait for the group admin to confirm your request.',
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Cancel own pending join request
router.delete('/:id/join', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const before = store.community_join_requests.length;
    store.community_join_requests = store.community_join_requests.filter(
      (r) => !(r.community_id === req.params.id && r.user_id === req.user.id && r.status === 'pending')
    );
    if (store.community_join_requests.length === before) {
      return res.status(404).json({ success: false, error: 'No pending join request found' });
    }
    db.save();
    res.json({ success: true, data: { message: 'Join request canceled' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// List pending join requests (Group Admin only)
router.get('/:id/requests', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (!isGroupAdmin(store, community, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Only the group admin can view join requests.' });
    }

    const pending = store.community_join_requests
      .filter((r) => r.community_id === community.id && r.status === 'pending')
      .map((r) => {
        const u = store.users.find((x) => x.id === r.user_id);
        return {
          ...r,
          name: u ? u.name : 'Student',
          avatar: u ? u.avatar : '',
          university: u ? u.university : '',
          program: u ? u.program : '',
        };
      });
    res.json({ success: true, data: pending });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Approve a pending join request (Group Admin only)
router.post('/:id/requests/:requestId/approve', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (!isGroupAdmin(store, community, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Only the group admin can approve members.' });
    }

    const joinReq = store.community_join_requests.find(
      (r) => r.id === req.params.requestId && r.community_id === community.id
    );
    if (!joinReq) return res.status(404).json({ success: false, error: 'Join request not found' });

    joinReq.status = 'approved';
    joinReq.reviewed_by = req.user.id;
    joinReq.reviewed_at = new Date().toISOString();

    if (!isGroupMember(store, community.id, joinReq.user_id)) {
      store.community_members.push({
        id: uuidv4(),
        community_id: community.id,
        user_id: joinReq.user_id,
        role: 'member',
        joined_at: new Date().toISOString(),
      });
      community.member_count = store.community_members.filter((cm) => cm.community_id === community.id).length;
    }

    const applicant = store.users.find((u) => u.id === joinReq.user_id);
    store.messages.push({
      id: uuidv4(),
      community_id: community.id,
      user_id: req.user.id,
      type: 'system',
      content: `${applicant?.name || 'A student'} joined the group.`,
      attachments: [],
      created_at: new Date().toISOString(),
    });

    db.save();
    res.json({ success: true, data: { message: 'Member approved', request: joinReq } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Reject a pending join request (Group Admin only)
router.post('/:id/requests/:requestId/reject', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (!isGroupAdmin(store, community, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Only the group admin can reject requests.' });
    }

    const joinReq = store.community_join_requests.find(
      (r) => r.id === req.params.requestId && r.community_id === community.id
    );
    if (!joinReq) return res.status(404).json({ success: false, error: 'Join request not found' });

    joinReq.status = 'rejected';
    joinReq.reviewed_by = req.user.id;
    joinReq.reviewed_at = new Date().toISOString();
    db.save();

    res.json({ success: true, data: { message: 'Join request declined', request: joinReq } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// View all group members (Members only)
router.get('/:id/members', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (!isGroupMember(store, community.id, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Join this group to view its members.' });
    }

    const members = store.community_members
      .filter((cm) => cm.community_id === community.id)
      .map((cm) => formatMember(store, community, cm));

    res.json({ success: true, data: members });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Group Admin: promote/demote member role
router.put('/:id/members/:userId/role', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (community.creator_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Only the group creator can manage admin roles.' });
    }
    if (req.params.userId === community.creator_id) {
      return res.status(400).json({ success: false, error: 'Cannot change creator role.' });
    }
    const member = store.community_members.find(
      (cm) => cm.community_id === community.id && cm.user_id === req.params.userId
    );
    if (!member) return res.status(404).json({ success: false, error: 'Member not found' });

    const role = req.body?.role === 'admin' ? 'admin' : 'member';
    member.role = role;
    db.save();
    res.json({ success: true, data: formatMember(store, community, member) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Group Admin: remove a member
router.delete('/:id/members/:userId', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (!isGroupAdmin(store, community, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Only group admins can remove members.' });
    }
    if (req.params.userId === community.creator_id) {
      return res.status(400).json({ success: false, error: 'Cannot remove the group creator.' });
    }

    const before = store.community_members.length;
    store.community_members = store.community_members.filter(
      (cm) => !(cm.community_id === community.id && cm.user_id === req.params.userId)
    );
    if (store.community_members.length === before) {
      return res.status(404).json({ success: false, error: 'Member not found' });
    }
    community.member_count = store.community_members.filter((cm) => cm.community_id === community.id).length;
    db.save();
    res.json({ success: true, data: { message: 'Member removed from group' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Leave community
router.post('/:id/leave', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (community.creator_id === req.user.id) {
      return res.status(400).json({ success: false, error: 'As the group creator and admin, delete the group instead of leaving.' });
    }

    const memIndex = store.community_members.findIndex(
      (cm) => cm.community_id === req.params.id && cm.user_id === req.user.id
    );
    if (memIndex === -1) return res.status(400).json({ success: false, error: 'Not a member' });

    store.community_members.splice(memIndex, 1);
    community.member_count = store.community_members.filter((cm) => cm.community_id === community.id).length;
    db.save();

    res.json({ success: true, data: { message: 'Left community' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get messages (Members only!)
router.get('/:id/messages', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    if (!isGroupMember(store, req.params.id, req.user.id)) {
      return res.status(403).json({ success: false, error: 'You must be an approved member to view group chat.' });
    }

    const messages = store.messages
      .filter((m) => m.community_id === req.params.id)
      .map((m) => formatMessage(store, m));
    res.json({ success: true, data: messages });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Send message (text and/or picture, video, audio, or file attachments)
router.post('/:id/messages', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    if (!isGroupMember(store, req.params.id, req.user.id)) {
      return res.status(403).json({ success: false, error: 'You must be an approved member to send messages.' });
    }

    const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const attachments = Array.isArray(req.body?.attachments)
      ? req.body.attachments
          .filter((a) => a && typeof a.url === 'string' && a.url.trim())
          .map((a) => ({
            url: a.url,
            name: String(a.name || a.originalName || 'Attachment').slice(0, 180),
            kind: ['image', 'video', 'audio', 'file'].includes(a.kind) ? a.kind : 'file',
            mimetype: a.mimetype || '',
            size: Number(a.size) || 0,
          }))
      : [];

    if (!rawContent && attachments.length === 0) {
      return res.status(400).json({ success: false, error: 'Message text or attachment is required' });
    }

    const newMsg = {
      id: uuidv4(),
      community_id: req.params.id,
      user_id: req.user.id,
      content: rawContent,
      attachments,
      edited: false,
      edited_at: null,
      created_at: new Date().toISOString(),
    };
    store.messages.push(newMsg);
    db.save();

    res.json({ success: true, data: formatMessage(store, newMsg) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Edit message (Author only, even after sending)
router.put('/:id/messages/:messageId', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    if (!isGroupMember(store, req.params.id, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Not a member of this group' });
    }

    const msg = store.messages.find(
      (m) => m.id === req.params.messageId && m.community_id === req.params.id
    );
    if (!msg) return res.status(404).json({ success: false, error: 'Message not found' });
    if (msg.type === 'system') {
      return res.status(400).json({ success: false, error: 'System messages cannot be edited' });
    }
    if (msg.user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'You can only edit your own messages' });
    }

    const nextContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const hasAttachments = Array.isArray(msg.attachments) && msg.attachments.length > 0;
    if (!nextContent && !hasAttachments) {
      return res.status(400).json({ success: false, error: 'Message content cannot be empty' });
    }

    msg.content = nextContent;
    msg.edited = true;
    msg.edited_at = new Date().toISOString();
    db.save();

    res.json({ success: true, data: formatMessage(store, msg) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete message (Author or Group Admin)
router.delete('/:id/messages/:messageId', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });

    const idx = store.messages.findIndex(
      (m) => m.id === req.params.messageId && m.community_id === req.params.id
    );
    if (idx === -1) return res.status(404).json({ success: false, error: 'Message not found' });

    const msg = store.messages[idx];
    const canDelete = msg.user_id === req.user.id || isGroupAdmin(store, community, req.user.id);
    if (!canDelete) {
      return res.status(403).json({ success: false, error: 'Not authorized to delete this message' });
    }

    store.messages.splice(idx, 1);
    db.save();
    res.json({ success: true, data: { message: 'Message deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---------- Group Audio/Video Call & WebRTC Signaling ----------

// Get active call status + pending WebRTC signals for current user
router.get('/:id/call', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    if (!isGroupMember(store, req.params.id, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Members only' });
    }

    const call = (store.community_calls || []).find(
      (c) => c.community_id === req.params.id && c.status === 'active'
    );
    if (!call) {
      return res.json({ success: true, data: { activeCall: null, signals: [] } });
    }

    // Heartbeat & prune stale participants
    const nowIso = new Date().toISOString();
    const me = (call.participants || []).find((p) => p.user_id === req.user.id);
    if (me) me.last_seen = nowIso;

    const activeSnapshot = getActiveCall(store, req.params.id);
    if (!activeSnapshot) {
      return res.json({ success: true, data: { activeCall: null, signals: [] } });
    }

    // Consume WebRTC signals targeted at this user
    const allSignals = Array.isArray(call.signals) ? call.signals : [];
    const mySignals = allSignals.filter((s) => s.to === req.user.id);
    if (mySignals.length > 0) {
      call.signals = allSignals.filter((s) => s.to !== req.user.id);
      db.save();
    }

    res.json({
      success: true,
      data: {
        activeCall: activeSnapshot,
        signals: mySignals,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Start or join a group call
router.post('/:id/call/start', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const community = store.communities.find((c) => c.id === req.params.id);
    if (!community) return res.status(404).json({ success: false, error: 'Community not found' });
    if (!isGroupMember(store, community.id, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Join this group to start or join a call.' });
    }

    const mode = req.body?.mode === 'video' ? 'video' : 'audio';
    const userRecord = store.users.find((u) => u.id === req.user.id);
    const nowIso = new Date().toISOString();

    let call = (store.community_calls || []).find(
      (c) => c.community_id === community.id && c.status === 'active'
    );

    if (!call) {
      call = {
        id: uuidv4(),
        community_id: community.id,
        mode,
        status: 'active',
        started_by: req.user.id,
        started_by_name: userRecord?.name || 'Student',
        started_at: nowIso,
        participants: [
          {
            user_id: req.user.id,
            name: userRecord?.name || 'Student',
            avatar: userRecord?.avatar || '',
            muted: Boolean(req.body?.muted),
            video: mode === 'video' && req.body?.video !== false,
            joined_at: nowIso,
            last_seen: nowIso,
          },
        ],
        signals: [],
      };
      store.community_calls.push(call);

      store.messages.push({
        id: uuidv4(),
        community_id: community.id,
        user_id: req.user.id,
        type: 'system',
        content: `${userRecord?.name || 'A member'} started a group ${mode} call.`,
        attachments: [],
        created_at: nowIso,
      });
    } else {
      const existing = call.participants.find((p) => p.user_id === req.user.id);
      if (existing) {
        existing.muted = Boolean(req.body?.muted);
        existing.video = req.body?.video !== undefined ? Boolean(req.body.video) : (mode === 'video');
        existing.last_seen = nowIso;
      } else {
        call.participants.push({
          user_id: req.user.id,
          name: userRecord?.name || 'Student',
          avatar: userRecord?.avatar || '',
          muted: Boolean(req.body?.muted),
          video: req.body?.video !== undefined ? Boolean(req.body.video) : (mode === 'video'),
          joined_at: nowIso,
          last_seen: nowIso,
        });
      }
    }

    db.save();
    res.json({ success: true, data: { ...call, signals: undefined } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update mute/camera state or send WebRTC signaling (offer/answer/ice)
router.post('/:id/call/signal', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    if (!isGroupMember(store, req.params.id, req.user.id)) {
      return res.status(403).json({ success: false, error: 'Members only' });
    }

    const call = (store.community_calls || []).find(
      (c) => c.community_id === req.params.id && c.status === 'active'
    );
    if (!call) return res.status(404).json({ success: false, error: 'No active call' });

    const nowIso = new Date().toISOString();
    const me = call.participants.find((p) => p.user_id === req.user.id);
    if (me) {
      me.last_seen = nowIso;
      if (req.body?.muted !== undefined) me.muted = Boolean(req.body.muted);
      if (req.body?.video !== undefined) me.video = Boolean(req.body.video);
    }

    if (req.body?.to && req.body?.signal) {
      if (!Array.isArray(call.signals)) call.signals = [];
      call.signals.push({
        id: uuidv4(),
        from: req.user.id,
        to: req.body.to,
        signal: req.body.signal,
        created_at: nowIso,
      });
    }

    db.save();
    res.json({ success: true, data: { ok: true } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Leave (or end if last participant / creator ends) a group call
router.post('/:id/call/leave', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const call = (store.community_calls || []).find(
      (c) => c.community_id === req.params.id && c.status === 'active'
    );
    if (!call) return res.json({ success: true, data: { ended: true } });

    const community = store.communities.find((c) => c.id === req.params.id);
    const endForAll = Boolean(req.body?.endForAll) && (call.started_by === req.user.id || isGroupAdmin(store, community, req.user.id));

    call.participants = (call.participants || []).filter((p) => p.user_id !== req.user.id);
    if (Array.isArray(call.signals)) {
      call.signals = call.signals.filter((s) => s.from !== req.user.id && s.to !== req.user.id);
    }

    if (endForAll || call.participants.length === 0) {
      call.status = 'ended';
      call.ended_at = new Date().toISOString();
      call.participants = [];
      call.signals = [];
      const durSec = Math.max(1, Math.round((Date.now() - new Date(call.started_at).getTime()) / 1000));
      const mins = Math.floor(durSec / 60);
      const secs = durSec % 60;
      store.messages.push({
        id: uuidv4(),
        community_id: req.params.id,
        user_id: req.user.id,
        type: 'system',
        content: `Group ${call.mode} call ended (${mins > 0 ? `${mins}m ${secs}s` : `${secs}s`}).`,
        attachments: [],
        created_at: call.ended_at,
      });
    }

    db.save();
    res.json({ success: true, data: { ended: call.status === 'ended' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete community (Premium creator only)
router.delete('/:id', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const store = db.getStore();
    ensureCommunityArrays(store);
    const idx = store.communities.findIndex((c) => c.id === req.params.id && c.creator_id === req.user.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Not authorized or community not found' });

    store.communities.splice(idx, 1);
    store.community_members = store.community_members.filter((cm) => cm.community_id !== req.params.id);
    store.community_join_requests = store.community_join_requests.filter((r) => r.community_id !== req.params.id);
    store.community_calls = store.community_calls.filter((c) => c.community_id !== req.params.id);
    store.messages = store.messages.filter((m) => m.community_id !== req.params.id);
    store.favorites = store.favorites.filter((f) => !(f.item_id === req.params.id && f.item_type === 'community'));
    db.save();

    res.json({ success: true, data: { message: 'Community deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
