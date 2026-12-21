const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const VALID_TYPES = ['student', 'seller', 'agent'];

// Real-life information a reviewer needs for each verification type
const REQUIRED_FIELDS = {
  student: ['full_name', 'university', 'student_id'],
  seller: ['full_name', 'national_id', 'phone'],
  agent: ['full_name', 'national_id', 'phone', 'agency_name'],
};

// GET /api/verification/my — current verification status + request history
router.get('/my', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const requests = (store.verification_requests || [])
      .filter(r => r.user_id === req.user.id)
      .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));

    res.json({
      success: true,
      data: {
        verification: user.verification || { type: null, status: 'unverified' },
        latestRequest: requests[0] || null,
        history: requests,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/verification/request — submit documents for admin review
router.post('/request', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const { type, details = {}, documents = [] } = req.body || {};

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ success: false, error: 'Invalid verification type. Must be student, seller, or agent.' });
    }
    if (user.verification?.status === 'verified' && user.verification?.type === type) {
      return res.status(400).json({ success: false, error: 'You are already verified for this account type.' });
    }
    if (!store.verification_requests) store.verification_requests = [];

    const existing = store.verification_requests.find(r => r.user_id === user.id && r.status === 'pending');
    if (existing) {
      return res.status(400).json({ success: false, error: 'You already have a verification request under review.' });
    }

    // Enforce the real-life information required for this type
    const required = REQUIRED_FIELDS[type] || [];
    const missing = required.filter(f => !String(details[f] || '').trim());
    if (missing.length) {
      return res.status(400).json({ success: false, error: `Missing required information: ${missing.join(', ')}.` });
    }
    if (!Array.isArray(documents) || documents.length === 0) {
      return res.status(400).json({ success: false, error: 'Please upload at least one supporting document (a clear photo of your ID).' });
    }

    const request = {
      id: uuidv4(),
      user_id: user.id,
      user_name: user.name,
      user_email: user.email,
      type,
      status: 'pending',
      details,
      documents,
      submitted_at: new Date().toISOString(),
    };
    store.verification_requests.unshift(request);

    // NOTE: the user's existing verified badge is left untouched — a pending
    // request never removes an already-approved verification.

    if (!store.admin_notifications) store.admin_notifications = [];
    store.admin_notifications.unshift({
      id: uuidv4(),
      title: 'New verification request',
      message: `${user.name} requested ${type} verification. Review their documents in Verifications.`,
      type: 'info',
      read: false,
      link: '/admin/verifications',
      created_at: new Date().toISOString(),
    });

    db.save();
    res.json({ success: true, data: request });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/verification/request/:id — cancel your own pending request
router.delete('/request/:id', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const list = store.verification_requests || [];
    const idx = list.findIndex(r => r.id === req.params.id && r.user_id === req.user.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Request not found' });
    if (list[idx].status !== 'pending') {
      return res.status(400).json({ success: false, error: 'Only pending requests can be cancelled.' });
    }

    list.splice(idx, 1);
    db.save();
    res.json({ success: true, data: { message: 'Verification request cancelled.' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
