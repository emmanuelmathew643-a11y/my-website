const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Events are authored and published by admins (see routes/admin.js). This
// router exposes the read-only, student-facing side: browse published events
// and register for them.
function publishedEvents(store) {
  return (store.events || []).filter(e => (e.status || 'published') === 'published');
}

function sortByDate(events) {
  return [...events].sort((a, b) => {
    const ta = new Date(a.date).getTime() || 0;
    const tb = new Date(b.date).getTime() || 0;
    return ta - tb;
  });
}

// GET /api/events  — list published events (search + category filters)
router.get('/', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const { search, category } = req.query;
    let events = publishedEvents(store);

    if (search) {
      const q = String(search).toLowerCase();
      events = events.filter(e =>
        e.title?.toLowerCase().includes(q) ||
        e.location?.toLowerCase().includes(q) ||
        e.organizer?.toLowerCase().includes(q)
      );
    }
    if (category && category !== 'All') {
      events = events.filter(e => e.category === category);
    }

    const categories = [...new Set(publishedEvents(store).map(e => e.category).filter(Boolean))];
    const list = sortByDate(events).map(e => {
      const registrations = e.registrations || [];
      return {
        ...e,
        registered_count: registrations.length,
        is_registered: req.user ? registrations.some(r => r.user_id === req.user.id) : false,
      };
    });
    res.json({ success: true, data: { events: list, total: list.length, categories } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/events/:id  — single published event
router.get('/:id', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const event = publishedEvents(store).find(e => e.id === req.params.id);
    if (!event) return res.status(404).json({ success: false, error: 'Event not found' });

    const registrations = event.registrations || [];
    const data = {
      ...event,
      registered_count: registrations.length,
      is_registered: req.user ? registrations.some(r => r.user_id === req.user.id) : false,
    };
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/events/:id/register  — register the signed-in student
router.post('/:id/register', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const event = (store.events || []).find(e => e.id === req.params.id);
    if (!event) return res.status(404).json({ success: false, error: 'Event not found' });
    if ((event.status || 'published') !== 'published') {
      return res.status(400).json({ success: false, error: 'This event is not open for registration' });
    }

    if (!Array.isArray(event.registrations)) event.registrations = [];
    if (event.registrations.some(r => r.user_id === req.user.id)) {
      return res.status(400).json({ success: false, error: 'You are already registered for this event' });
    }

    const capacity = Number(event.capacity) || 0;
    if (capacity > 0 && event.registrations.length >= capacity) {
      return res.status(400).json({ success: false, error: 'This event is fully booked' });
    }

    const user = (store.users || []).find(u => u.id === req.user.id);
    event.registrations.push({
      id: uuidv4(),
      user_id: req.user.id,
      name: user?.name || req.user.name || 'Student',
      email: user?.email || req.user.email || '',
      registered_at: new Date().toISOString(),
    });
    event.registered_count = event.registrations.length;
    db.save();

    res.json({ success: true, data: { registered_count: event.registered_count, is_registered: true } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
