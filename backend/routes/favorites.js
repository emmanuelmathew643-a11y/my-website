const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get all favorites grouped
router.get('/', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const userFavs = store.favorites.filter(f => f.user_id === req.user.id);

    const grouped = { housing: [], marketplace: [], community: [], opportunity: [], service: [] };

    userFavs.forEach(fav => {
      let item = null;
      if (fav.item_type === 'housing') item = store.houses.find(h => h.id === fav.item_id);
      else if (fav.item_type === 'marketplace') item = store.products.find(p => p.id === fav.item_id);
      else if (fav.item_type === 'community') item = store.communities.find(c => c.id === fav.item_id);
      else if (fav.item_type === 'opportunity') item = store.opportunities.find(o => o.id === fav.item_id);
      else if (fav.item_type === 'service') item = (store.services || []).find(s => s.id === fav.item_id);

      if (item && grouped[fav.item_type]) {
        grouped[fav.item_type].push({ ...fav, item });
      }
    });

    res.json({ success: true, data: grouped });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Add favorite
router.post('/', authMiddleware, (req, res) => {
  try {
    const { item_id, item_type } = req.body;
    if (!item_id || !item_type) return res.status(400).json({ success: false, error: 'item_id and item_type required' });

    const store = db.getStore();
    const exists = store.favorites.find(f => f.user_id === req.user.id && f.item_id === item_id && f.item_type === item_type);
    if (exists) return res.status(400).json({ success: false, error: 'Already in favorites' });

    const newFav = {
      id: uuidv4(),
      user_id: req.user.id,
      item_id,
      item_type,
      created_at: new Date().toISOString()
    };
    store.favorites.push(newFav);
    db.save();

    res.json({ success: true, data: newFav });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Remove favorite by favorite ID or Item ID
router.delete('/:id', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = store.favorites.findIndex(
      f => (f.id === req.params.id || f.item_id === req.params.id) && f.user_id === req.user.id
    );
    if (idx !== -1) {
      store.favorites.splice(idx, 1);
      db.save();
    }
    res.json({ success: true, data: { message: 'Removed from favorites' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Toggle Favorite (Add if not present, Remove if present)
router.post('/toggle', authMiddleware, (req, res) => {
  try {
    const { item_id, item_type } = req.body;
    if (!item_id || !item_type) {
      return res.status(400).json({ success: false, error: 'item_id and item_type required' });
    }
    const store = db.getStore();
    const existingIndex = store.favorites.findIndex(
      f => f.user_id === req.user.id && f.item_id === item_id && f.item_type === item_type
    );

    if (existingIndex !== -1) {
      store.favorites.splice(existingIndex, 1);
      db.save();
      return res.json({ success: true, data: { favorited: false, item_id, item_type } });
    } else {
      const newFav = {
        id: uuidv4(),
        user_id: req.user.id,
        item_id,
        item_type,
        created_at: new Date().toISOString()
      };
      store.favorites.push(newFav);
      db.save();
      return res.json({ success: true, data: { favorited: true, item_id, item_type, id: newFav.id } });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get user favorite item IDs
router.get('/ids', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const userFavs = store.favorites.filter(f => f.user_id === req.user.id);
    const itemIds = userFavs.map(f => f.item_id);
    res.json({ success: true, data: itemIds });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
