const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const DEFAULT_MARKETPLACE_CATEGORIES = [
  'Electronics',
  'Books',
  'Furniture',
  'Clothing',
  'Stationery',
  'Appliances',
  'Other',
];

// Public platform configuration + published announcements (no auth required).
router.get('/public', (req, res) => {
  try {
    const store = db.getStore();
    const ps = store.platform_settings || {};
    const announcements = (store.announcements || [])
      .filter(a => a.status === 'published')
      .slice(0, 6);
    const productCats = (store.products || []).map(p => p.category).filter(Boolean);
    const customCats = Array.isArray(ps.marketplaceCategories) ? ps.marketplaceCategories : [];
    const marketplaceCategories = Array.from(new Set([...DEFAULT_MARKETPLACE_CATEGORIES, ...customCats, ...productCats]));
    res.json({
      success: true,
      data: {
        siteName: ps.platform_name || ps.siteName || 'Student Hub Rwanda',
        supportEmail: ps.support_email || ps.supportEmail || '',
        supportPhone: ps.support_phone || ps.contactPhone || '',
        maintenanceMode: ps.maintenance_mode ?? ps.maintenanceMode ?? false,
        allowRegistrations: ps.allow_registrations ?? ps.allowRegistrations ?? true,
        announcement: ps.announcement || '',
        showAnnouncement: ps.show_announcement || false,
        premiumMonthlyPrice: ps.monthly_price || ps.premiumMonthlyPrice || 5000,
        premiumYearlyPrice: ps.yearly_price || ps.premiumYearlyPrice || 50000,
        momoNumber: ps.momo_number || ps.momoNumber || '',
        announcements,
        marketplaceCategories,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get settings
router.get('/', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    let settings = store.settings.find(s => s.user_id === req.user.id);
    if (!settings) {
      settings = {
        id: uuidv4(),
        user_id: req.user.id,
        theme: 'light',
        font_size: 'medium',
        language: 'en',
        country: 'Rwanda',
        notifications_enabled: 1,
        email_notifications: 1
      };
      store.settings.push(settings);
      db.save();
    }
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update settings
router.put('/', authMiddleware, (req, res) => {
  try {
    const { theme, font_size, language, country, notifications_enabled } = req.body;
    const store = db.getStore();
    let idx = store.settings.findIndex(s => s.user_id === req.user.id);
    if (idx === -1) {
      const s = {
        id: uuidv4(),
        user_id: req.user.id,
        theme: theme || 'light',
        font_size: font_size || 'medium',
        language: language || 'en',
        country: country || 'Rwanda',
        notifications_enabled: notifications_enabled !== undefined ? (notifications_enabled ? 1 : 0) : 1
      };
      store.settings.push(s);
      idx = store.settings.length - 1;
    } else {
      store.settings[idx] = {
        ...store.settings[idx],
        theme: theme !== undefined ? theme : store.settings[idx].theme,
        font_size: font_size !== undefined ? font_size : store.settings[idx].font_size,
        language: language !== undefined ? language : store.settings[idx].language,
        country: country !== undefined ? country : store.settings[idx].country,
        notifications_enabled: notifications_enabled !== undefined ? (notifications_enabled ? 1 : 0) : store.settings[idx].notifications_enabled,
      };
    }
    db.save();

    res.json({ success: true, data: store.settings[idx] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
