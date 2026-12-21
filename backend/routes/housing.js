const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, optionalAuth, premiumMiddleware } = require('../middleware/auth');

const router = express.Router();

// List all houses
router.get('/', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const { search, location, minPrice, maxPrice, rooms, type } = req.query;

    let houses = store.houses.map(h => {
      const owner = store.users.find(u => u.id === h.user_id);
      return {
        ...h,
        owner_name: owner ? owner.name : (h.owner_name || 'Landlord'),
        owner_phone: owner ? owner.phone : (h.contact_phone || '')
      };
    });

    // Filter by approval/publication status: public visitors see available/published, owners see their own items as well
    houses = houses.filter(h => {
      const isPublic = h.status === 'available' || h.status === 'published' || !h.status;
      const isOwner = req.user && req.user.id === h.user_id;
      return isPublic || isOwner;
    });

    if (search) {
      const s = search.toLowerCase();
      houses = houses.filter(h => h.title.toLowerCase().includes(s) || h.description.toLowerCase().includes(s));
    }
    if (location) {
      houses = houses.filter(h => h.location.toLowerCase().includes(location.toLowerCase()));
    }
    if (minPrice) {
      houses = houses.filter(h => Number(h.price) >= Number(minPrice));
    }
    if (maxPrice) {
      houses = houses.filter(h => Number(h.price) <= Number(maxPrice));
    }
    if (rooms) {
      houses = houses.filter(h => Number(h.rooms) >= Number(rooms));
    }
    if (type) {
      houses = houses.filter(h => (h.type || '').toLowerCase() === type.toLowerCase());
    }

    res.json({ success: true, data: houses });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// List current user's own houses (including pending / rented / rejected)
router.get('/mine', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const mine = (store.houses || []).filter(h => h.user_id === req.user.id);
    res.json({ success: true, data: mine });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Roommate Finder: list students looking for a roommate (auth required so contacts stay private).
// NOTE: must be declared before '/:id' so it is not treated as a house id.
router.get('/roommates', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const { university, location, budget, move_in } = req.query;

    const parseRange = (value) => {
      const s = String(value || '').trim();
      if (!s) return null;
      if (s.endsWith('+')) {
        const n = Number(s.slice(0, -1));
        return Number.isNaN(n) ? null : [n, Infinity];
      }
      const [a, b] = s.split('-').map(Number);
      if (Number.isNaN(a) || Number.isNaN(b)) return null;
      return [a, b];
    };
    const wantBudget = parseRange(budget);

    let people = store.users.filter(u => u.looking_for_roommate === true);
    // Don't show the searcher their own entry
    people = people.filter(u => u.id !== req.user.id);

    if (university) {
      const q = university.toLowerCase();
      people = people.filter(u => (u.university || '').toLowerCase().includes(q));
    }
    if (location) {
      const q = location.toLowerCase();
      people = people.filter(u => (u.city || '').toLowerCase().includes(q));
    }
    if (wantBudget) {
      people = people.filter(u => {
        const have = parseRange(u.roommate_budget);
        if (!have) return true; // no declared budget -> still show
        return have[0] <= wantBudget[1] && wantBudget[0] <= have[1];
      });
    }
    if (move_in) {
      const wanted = new Date(move_in).getTime();
      if (!Number.isNaN(wanted)) {
        people = people.filter(u => {
          if (!u.roommate_move_in) return true;
          const d = new Date(u.roommate_move_in).getTime();
          return Number.isNaN(d) || d <= wanted;
        });
      }
    }

    const data = people.map(u => ({
      id: u.id,
      name: u.name,
      avatar: u.avatar || '',
      university: u.university || '',
      program: u.program || '',
      year: u.year || '',
      city: u.city || '',
      country: u.country || 'Rwanda',
      phone: u.phone || '',
      email: u.email || '',
      budget: u.roommate_budget || '',
      move_in: u.roommate_move_in || '',
      note: u.roommate_note || '',
      verification: u.verification?.status === 'verified' ? u.verification.type : ''
    }));

    res.json({ success: true, data, total: data.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get house details
router.get('/:id', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const house = store.houses.find(h => h.id === req.params.id);
    if (!house) return res.status(404).json({ success: false, error: 'House not found' });

    const owner = store.users.find(u => u.id === house.user_id);
    res.json({
      success: true,
      data: {
        ...house,
        owner_name: owner ? owner.name : (house.owner_name || 'Host'),
        owner_phone: owner ? owner.phone : (house.contact_phone || ''),
        owner_email: owner ? owner.email : (house.contact_email || '')
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create house listing (Premium only)
router.post('/', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const { title, description, price, location, area, rooms, bathrooms, amenities, images, videos, video_url, contact_phone, contact_email, type } = req.body;
    if (!title || !description || !price || !location) {
      return res.status(400).json({ success: false, error: 'Title, description, price, and location are required' });
    }
    const store = db.getStore();
    const parsedVideos = Array.isArray(videos) ? videos : (typeof videos === 'string' && videos ? [videos] : (video_url ? [video_url] : []));
    const newHouse = {
      id: uuidv4(),
      user_id: req.user.id,
      title,
      description,
      price: Number(price),
      currency: 'RWF',
      location,
      area: area || '',
      rooms: Number(rooms) || 1,
      bathrooms: Number(bathrooms) || 1,
      amenities: JSON.stringify(amenities || []),
      images: JSON.stringify(Array.isArray(images) ? images : []),
      videos: JSON.stringify(parsedVideos),
      video_url: video_url || (parsedVideos[0] || ''),
      contact_phone: contact_phone || '',
      contact_email: contact_email || '',
      status: (store.platform_settings?.auto_approve_listings ?? false) ? 'available' : 'pending',
      type: type || 'For Rent',
      created_at: new Date().toISOString()
    };
    store.houses.unshift(newHouse);
    db.save();

    res.json({ success: true, data: newHouse });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update house listing (Owner or Admin)
router.put('/:id', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const house = store.houses.find(h => h.id === req.params.id);
    if (!house) return res.status(404).json({ success: false, error: 'House not found' });
    const isOwner = house.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, error: 'Not authorized to edit this listing' });
    }

    const { title, description, price, location, area, rooms, bathrooms, amenities, images, videos, video_url, contact_phone, contact_email, type, status } = req.body;
    if (title) house.title = title;
    if (description) house.description = description;
    if (price !== undefined) house.price = Number(price);
    if (location) house.location = location;
    if (area !== undefined) house.area = area;
    if (rooms !== undefined) house.rooms = Number(rooms);
    if (bathrooms !== undefined) house.bathrooms = Number(bathrooms);
    if (amenities !== undefined) house.amenities = JSON.stringify(amenities);
    if (images !== undefined) house.images = JSON.stringify(Array.isArray(images) ? images : []);
    if (videos !== undefined || video_url !== undefined) {
      const parsedVideos = Array.isArray(videos) ? videos : (typeof videos === 'string' && videos ? [videos] : (video_url ? [video_url] : []));
      house.videos = JSON.stringify(parsedVideos);
      house.video_url = video_url || parsedVideos[0] || '';
    }
    if (contact_phone !== undefined) house.contact_phone = contact_phone;
    if (contact_email !== undefined) house.contact_email = contact_email;
    if (type) house.type = type;
    if (status) {
      if (isAdmin) {
        house.status = status;
      } else if (
        isOwner &&
        ['available', 'rented'].includes(status) &&
        ['available', 'published', 'rented'].includes(house.status || 'available')
      ) {
        house.status = status;
      }
    }
    house.updated_at = new Date().toISOString();

    db.save();
    res.json({ success: true, data: house });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete house (Premium only)
router.delete('/:id', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const store = db.getStore();
    const index = store.houses.findIndex(h => h.id === req.params.id && h.user_id === req.user.id);
    if (index === -1) return res.status(404).json({ success: false, error: 'House not found or not authorized' });

    store.houses.splice(index, 1);
    store.favorites = store.favorites.filter(f => !(f.item_id === req.params.id && f.item_type === 'housing'));
    db.save();

    res.json({ success: true, data: { message: 'House deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Send interest
router.post('/:id/interest', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const house = store.houses.find(h => h.id === req.params.id);
    if (!house) return res.status(404).json({ success: false, error: 'House not found' });

    store.housing_interests.push({
      id: uuidv4(),
      house_id: req.params.id,
      user_id: req.user.id,
      message: req.body.message || '',
      created_at: new Date().toISOString()
    });
    db.save();

    res.json({ success: true, data: { message: 'Interest sent successfully' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
