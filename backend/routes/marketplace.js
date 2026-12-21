const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware, optionalAuth, premiumMiddleware } = require('../middleware/auth');

const router = express.Router();

// List products
router.get('/', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const { search, category, condition } = req.query;

    let products = store.products.map(p => {
      const seller = store.users.find(u => u.id === p.user_id);
      return {
        ...p,
        seller_name: seller ? seller.name : 'Student Seller',
        seller_phone: seller ? seller.phone : ''
      };
    });

    // Filter by approval/publication status: public visitors see available/active/published, owners see their own items as well
    products = products.filter(p => {
      const isPublic = p.status === 'available' || p.status === 'active' || p.status === 'published' || !p.status;
      const isOwner = req.user && req.user.id === p.user_id;
      return isPublic || isOwner;
    });

    if (search) {
      const s = search.toLowerCase();
      products = products.filter(p => p.title.toLowerCase().includes(s) || p.description.toLowerCase().includes(s));
    }
    if (category) {
      products = products.filter(p => p.category.toLowerCase() === category.toLowerCase());
    }
    if (condition) {
      products = products.filter(p => p.condition.toLowerCase() === condition.toLowerCase());
    }

    res.json({ success: true, data: products });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// List current user's own products (including pending / sold / rejected)
router.get('/mine', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const mine = (store.products || []).filter(p => p.user_id === req.user.id);
    res.json({ success: true, data: mine });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get product details
router.get('/:id', optionalAuth, (req, res) => {
  try {
    const store = db.getStore();
    const product = store.products.find(p => p.id === req.params.id);
    if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

    const seller = store.users.find(u => u.id === product.user_id);
    res.json({
      success: true,
      data: {
        ...product,
        seller_name: seller ? seller.name : 'Student',
        seller_phone: seller ? seller.phone : '',
        seller_email: seller ? seller.email : ''
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create product (Premium only)
router.post('/', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const { title, description, price, category, condition, location, images, contact_phone, contact_email } = req.body;
    if (!title || !description || !price) {
      return res.status(400).json({ success: false, error: 'Title, description, and price are required' });
    }
    const store = db.getStore();
    const newProd = {
      id: uuidv4(),
      user_id: req.user.id,
      title,
      description,
      price: Number(price),
      currency: 'RWF',
      category: category || 'General',
      condition: condition || 'Used - Good',
      location: location || 'Kigali',
      images: JSON.stringify(Array.isArray(images) ? images : []),
      contact_phone: contact_phone || '',
      contact_email: contact_email || '',
      status: (store.platform_settings?.auto_approve_listings ?? false) ? 'available' : 'pending',
      created_at: new Date().toISOString()
    };
    store.products.unshift(newProd);
    db.save();

    res.json({ success: true, data: newProd });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update product (Owner or Admin)
router.put('/:id', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const product = (store.products || []).find(p => p.id === req.params.id);
    if (!product) return res.status(404).json({ success: false, error: 'Product not found' });

    const isOwner = product.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, error: 'Not authorized to edit this listing' });
    }

    const { title, description, price, category, condition, location, images, contact_phone, contact_email, status } = req.body;
    if (title) product.title = String(title).trim();
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = Number(price);
    if (category) product.category = category;
    if (condition) product.condition = condition;
    if (location !== undefined) product.location = location;
    if (images !== undefined) product.images = JSON.stringify(Array.isArray(images) ? images : []);
    if (contact_phone !== undefined) product.contact_phone = contact_phone;
    if (contact_email !== undefined) product.contact_email = contact_email;
    if (status) {
      if (isAdmin) {
        product.status = status;
      } else if (
        isOwner &&
        ['available', 'sold'].includes(status) &&
        ['available', 'active', 'published', 'sold'].includes(product.status || 'available')
      ) {
        product.status = status;
      }
    }
    product.updated_at = new Date().toISOString();

    db.save();
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete product (Premium only)
router.delete('/:id', [authMiddleware, premiumMiddleware], (req, res) => {
  try {
    const store = db.getStore();
    const idx = store.products.findIndex(p => p.id === req.params.id && p.user_id === req.user.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Product not found or not authorized' });

    store.products.splice(idx, 1);
    store.favorites = store.favorites.filter(f => !(f.item_id === req.params.id && f.item_type === 'marketplace'));
    db.save();

    res.json({ success: true, data: { message: 'Product deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
