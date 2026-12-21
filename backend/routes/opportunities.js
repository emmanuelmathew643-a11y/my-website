const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, optionalAuth, premiumMiddleware } = require('../middleware/auth');

const router = express.Router();

// List opportunities
router.get('/', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const { search, type, location } = req.query;

    let opps = store.opportunities.map(o => {
      const poster = store.users.find(u => u.id === o.user_id);
      return {
        ...o,
        poster_name: poster ? poster.name : 'Employer'
      };
    });

    // Filter by active/published status for public users, owners can see their own
    opps = opps.filter(o => {
      const isPublic = o.status === 'active' || o.status === 'published' || !o.status;
      const isOwner = req.user && req.user.id === o.user_id;
      return isPublic || isOwner;
    });

    if (search) {
      const s = search.toLowerCase();
      opps = opps.filter(o => o.title.toLowerCase().includes(s) || o.company.toLowerCase().includes(s) || o.description.toLowerCase().includes(s));
    }
    if (type && type !== 'All') {
      opps = opps.filter(o => o.type.toLowerCase() === type.toLowerCase());
    }
    if (location) {
      opps = opps.filter(o => o.location.toLowerCase().includes(location.toLowerCase()));
    }

    res.json({ success: true, data: opps });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get opportunity details
router.get('/:id', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const opp = store.opportunities.find(o => o.id === req.params.id);
    if (!opp) return res.status(404).json({ success: false, error: 'Opportunity not found' });

    const hasApplied = req.user
      ? store.applications.some(a => a.opportunity_id === opp.id && a.user_id === req.user.id)
      : false;

    res.json({
      success: true,
      data: {
        ...opp,
        has_applied: hasApplied
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create opportunity (Premium only)
router.post('/', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const { title, company, description, type, location, remote_possible, deadline, requirements, salary, images, contact_email, external_url } = req.body;
    if (!title || !company || !description) {
      return res.status(400).json({ success: false, error: 'Title, company, and description are required' });
    }
    const store = db.getStore();
    const newOpp = {
      id: uuidv4(),
      user_id: req.user.id,
      title,
      company,
      description,
      type: type || 'Internship',
      location: location || 'Kigali',
      remote_possible: remote_possible ? 1 : 0,
      deadline: deadline || '',
      requirements: requirements || '',
      salary: salary || '',
      images: JSON.stringify(Array.isArray(images) ? images : []),
      contact_email: contact_email || '',
      external_url: external_url || '',
      status: (store.platform_settings?.auto_approve_listings ?? false) ? 'active' : 'pending',
      created_at: new Date().toISOString()
    };
    store.opportunities.unshift(newOpp);
    db.save();

    res.json({ success: true, data: newOpp });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Apply
router.post('/:id/apply', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const opp = store.opportunities.find(o => o.id === req.params.id);
    if (!opp) return res.status(404).json({ success: false, error: 'Opportunity not found' });

    const exists = store.applications.find(a => a.opportunity_id === req.params.id && a.user_id === req.user.id);
    if (exists) return res.status(400).json({ success: false, error: 'Already applied' });

    store.applications.push({
      id: uuidv4(),
      opportunity_id: req.params.id,
      user_id: req.user.id,
      cover_letter: req.body.cover_letter || '',
      resume_link: req.body.resume_link || '',
      applied_at: new Date().toISOString()
    });
    db.save();

    res.json({ success: true, data: { message: 'Application submitted successfully' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete (Premium only)
router.delete('/:id', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const store = db.getStore();
    const idx = store.opportunities.findIndex(o => o.id === req.params.id && o.user_id === req.user.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Opportunity not found or not authorized' });

    store.opportunities.splice(idx, 1);
    store.favorites = store.favorites.filter(f => !(f.item_id === req.params.id && f.item_type === 'opportunity'));
    db.save();

    res.json({ success: true, data: { message: 'Opportunity deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
