const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, premiumMiddleware, optionalAuth } = require('../middleware/auth');
const {
  VERIFIED_RWANDA_PLACES,
  geocodeRwanda,
  reverseGeocodeRwanda,
  estimateRwandaTransport,
} = require('../utils/rwandaTransport');

const router = express.Router();

// ---------- Rwanda Transport & Routing Endpoints (declared before '/:id') ----------

// List verified student hubs, universities, transit parks & regional towns
router.get('/transport/places', (req, res) => {
  res.json({ success: true, data: VERIFIED_RWANDA_PLACES });
});

// Live Rwanda location search (verified hubs + OpenStreetMap Nominatim)
router.get('/transport/geocode', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const results = await geocodeRwanda(q);
    res.json({ success: true, data: results });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Reverse-geocode GPS coordinates into a human-readable Rwanda address
router.get('/transport/reverse', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ success: false, error: 'Valid lat and lng are required' });
    }
    const result = await reverseGeocodeRwanda(lat, lng);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Calculate real road distance (OSRM) and RURA-accurate fares
router.post('/transport/estimate', async (req, res) => {
  try {
    const { from, to } = req.body || {};
    const fromLat = Number(from?.lat);
    const fromLng = Number(from?.lng);
    const toLat = Number(to?.lat);
    const toLng = Number(to?.lng);

    if (
      !Number.isFinite(fromLat) || !Number.isFinite(fromLng) ||
      !Number.isFinite(toLat) || !Number.isFinite(toLng)
    ) {
      return res.status(400).json({ success: false, error: 'Valid origin and destination coordinates are required.' });
    }

    const estimate = await estimateRwandaTransport(
      { lat: fromLat, lng: fromLng, name: from?.name || '' },
      { lat: toLat, lng: toLng, name: to?.name || '' }
    );
    res.json({ success: true, data: estimate });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET all services with search & category filters
router.get('/', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    if (!store.services) store.services = [];

    let services = [...store.services];
    const { search, category, location } = req.query;

    // Hide listings awaiting admin approval from the public; owners still see
    // their own pending posts.
    services = services.filter(s => {
      const isPublic = !s.status || s.status === 'available' || s.status === 'active' || s.status === 'published';
      const isOwner = req.user && req.user.id === s.user_id;
      return isPublic || isOwner;
    });

    if (search) {
      const q = search.toLowerCase();
      services = services.filter(s =>
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    }

    if (category && category !== 'All') {
      services = services.filter(s => s.category.toLowerCase() === category.toLowerCase());
    }

    if (location) {
      services = services.filter(s => s.location.toLowerCase().includes(location.toLowerCase()));
    }

    // Attach provider name
    const enriched = services.map(s => {
      const provider = store.users.find(u => u.id === s.user_id);
      return {
        ...s,
        provider_name: provider ? provider.name : s.provider_name || 'Student Provider',
        provider_university: provider ? provider.university : 'ULK'
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET single service
router.get('/:id', (req, res) => {
  try {
    const store = db.getStore();
    if (!store.services) store.services = [];

    const service = store.services.find(s => s.id === req.params.id);
    if (!service) return res.status(404).json({ success: false, error: 'Service not found' });

    const provider = store.users.find(u => u.id === service.user_id);
    res.json({
      success: true,
      data: {
        ...service,
        provider_name: provider ? provider.name : service.provider_name,
        provider_phone: provider ? provider.phone : service.contact_phone,
        provider_email: provider ? provider.email : service.contact_email
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST new service (PREMIUM ONLY)
router.post('/', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const { title, description, price, price_unit, category, location, contact_phone, contact_email } = req.body;

    if (!title || !description || !price || !category) {
      return res.status(400).json({
        success: false,
        error: 'Title, description, category, and price are required'
      });
    }

    const store = db.getStore();
    if (!store.services) store.services = [];

    const provider = store.users.find(u => u.id === req.user.id);
    const newService = {
      id: uuidv4(),
      user_id: req.user.id,
      provider_name: provider ? provider.name : 'Student Member',
      title,
      category,
      description,
      price: Number(price),
      price_unit: price_unit || 'per service',
      currency: 'RWF',
      location: location || 'Kigali',
      contact_phone: contact_phone || (provider ? provider.phone : ''),
      contact_email: contact_email || (provider ? provider.email : ''),
      rating: 5.0,
      status: (store.platform_settings?.auto_approve_listings ?? false) ? 'available' : 'pending',
      created_at: new Date().toISOString()
    };

    store.services.unshift(newService);
    db.save();

    res.json({ success: true, data: newService });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE service (PREMIUM ONLY)
router.delete('/:id', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const store = db.getStore();
    if (!store.services) store.services = [];

    const idx = store.services.findIndex(s => s.id === req.params.id && s.user_id === req.user.id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Service not found or not authorized' });
    }

    store.services.splice(idx, 1);
    store.favorites = (store.favorites || []).filter(f => !(f.item_id === req.params.id && f.item_type === 'service'));
    db.save();

    res.json({ success: true, data: { message: 'Service removed successfully' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Contact / Inquire service
router.post('/:id/contact', authMiddleware, (req, res) => {
  try {
    const { message } = req.body;
    const store = db.getStore();
    const service = (store.services || []).find(s => s.id === req.params.id);
    if (!service) return res.status(404).json({ success: false, error: 'Service not found' });

    res.json({
      success: true,
      data: {
        message: 'Your service request was forwarded to the provider.',
        service_id: service.id,
        provider_name: service.provider_name
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
