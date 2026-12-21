const express = require('express');
const { v4: uuidv4 } = require('uuid');

const { db } = require('../database/init');
const { authMiddleware, adminOnly } = require('../middleware/auth');

const router = express.Router();

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

// Plan prices come from the admin-managed platform settings so the amount a
// student is asked to send always matches what administrators configured.
const DEFAULT_PLAN_PRICES = {
  monthly: { amount: 5000, currency: 'RWF', label: 'Monthly Pass' },
  yearly: { amount: 50000, currency: 'RWF', label: 'Annual Pass' }
};

// --------------------------------------------------
// COMMON HELPERS
// --------------------------------------------------

function getPaymentStore() {
  const store = db.getStore();

  if (!store.payments) store.payments = [];
  if (!store.users) store.users = [];

  return store;
}

function getSafeUser(user) {
  if (!user) return null;

  const { password: _password, ...userData } = user;

  return userData;
}

function getPlan(billingCycle) {
  const store = db.getStore();
  const settings = store.platform_settings || {};

  const plans = {
    monthly: {
      amount: Number(settings.monthly_price || settings.premiumMonthlyPrice) || DEFAULT_PLAN_PRICES.monthly.amount,
      currency: 'RWF',
      label: 'Monthly Pass'
    },
    yearly: {
      amount: Number(settings.yearly_price || settings.premiumYearlyPrice) || DEFAULT_PLAN_PRICES.yearly.amount,
      currency: 'RWF',
      label: 'Annual Pass'
    }
  };

  return plans[billingCycle] || null;
}

function getPlatformMomoNumber(store) {
  return String(
    store.platform_settings?.momo_number ||
    store.platform_settings?.momoNumber ||
    process.env.PLATFORM_MOMO_NUMBER ||
    ''
  ).trim();
}

function normalizeMsisdn(input) {
  const digits = String(input || '').replace(/\D/g, '');

  if (digits.startsWith('250')) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `250${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith('7')) return `250${digits}`;

  return digits;
}

function notifyAdmins(store, notification) {
  if (!store.admin_notifications) store.admin_notifications = [];

  store.admin_notifications.unshift({
    id: uuidv4(),
    read: false,
    created_at: new Date().toISOString(),
    ...notification
  });
}

// --------------------------------------------------
// USER: SUBMIT A MoMo PAYMENT (WITH SCREENSHOT)
// --------------------------------------------------
// The user sends the money to the platform MoMo number, then uploads a
// screenshot of the payment. An administrator reviews the screenshot and
// either approves (activating Premium) or rejects the request.

router.post('/momo-request', authMiddleware, async (req, res) => {
  try {
    const {
      phone,
      billing_cycle = 'monthly',
      screenshot_url,
      transaction_ref,
      sender_name,
      note
    } = req.body || {};

    if (!phone) {
      return res.status(400).json({
        success: false,
        error: 'Your MoMo phone number is required.'
      });
    }

    if (!screenshot_url) {
      return res.status(400).json({
        success: false,
        error: 'A screenshot of your MoMo payment is required.'
      });
    }

    const plan = getPlan(billing_cycle);

    if (!plan) {
      return res.status(400).json({
        success: false,
        error: 'Invalid billing cycle.'
      });
    }

    const store = getPaymentStore();

    const user = store.users.find(u => u.id === req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found.'
      });
    }

    const msisdn = normalizeMsisdn(phone);

    if (!/^2507\d{8}$/.test(msisdn)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid Rwandan mobile number (e.g. 0788123456).'
      });
    }

    const momoNumber = getPlatformMomoNumber(store);
    if (!momoNumber) {
      return res.status(400).json({
        success: false,
        error: 'Platform MTN MoMo number has not been configured yet. Please contact an administrator.'
      });
    }

    // A user may only have one pending request at a time. If one already
    // exists, update its screenshot/details instead of creating a duplicate.
    const existingPending = store.payments.find(
      p =>
        p.user_id === req.user.id &&
        p.provider === 'mtn_momo' &&
        p.status === 'pending'
    );

    const paymentFields = {
      phone: `+${msisdn}`,
      billing_cycle,
      amount: plan.amount,
      currency: plan.currency,
      momo_number: momoNumber,
      screenshot_url,
      transaction_ref: transaction_ref || '',
      sender_name: sender_name || user.name || '',
      note: note || '',
      updated_at: new Date().toISOString()
    };

    if (existingPending) {
      Object.assign(existingPending, paymentFields);

      notifyAdmins(store, {
        title: 'MoMo payment updated',
        message:
          `${user.name || 'A student'} updated their Premium payment proof ` +
          `(${plan.amount.toLocaleString()} ${plan.currency}). Review the new screenshot in Payments.`,
        type: 'warning',
        payment_id: existingPending.id
      });

      db.save();

      return res.json({
        success: true,
        data: {
          reference_id: existingPending.momo_reference_id,
          payment_id: existingPending.id,
          status: 'pending_manual',
          momo_number: momoNumber,
          amount: plan.amount,
          currency: plan.currency,
          message:
            'Your payment proof has been updated and is awaiting admin review.'
        }
      });
    }

    const payment = {
      id: uuidv4(),
      user_id: req.user.id,

      provider: 'mtn_momo',

      momo_reference_id: uuidv4(),

      ...paymentFields,

      status: 'pending',

      payment_method: 'momo',

      created_at: new Date().toISOString()
    };

    store.payments.push(payment);

    notifyAdmins(store, {
      title: 'New MoMo payment to verify',
      message:
        `${user.name || 'A student'} submitted a Premium payment of ` +
        `${plan.amount.toLocaleString()} ${plan.currency}. ` +
        `Check the payment screenshot and confirm it in Payments.`,
      type: 'warning',
      payment_id: payment.id
    });

    db.save();

    return res.json({
      success: true,
      data: {
        reference_id: payment.momo_reference_id,
        payment_id: payment.id,
        status: 'pending_manual',
        momo_number: momoNumber,
        amount: plan.amount,
        currency: plan.currency,
        message:
          `Your payment proof was submitted. An administrator will verify ` +
          `your screenshot and activate Premium shortly.`
      }
    });

  } catch (err) {
    console.error('[payments] momo-request error:', err);

    return res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// --------------------------------------------------
// USER: CHECK MANUAL PAYMENT STATUS
// --------------------------------------------------

router.post('/momo-status', authMiddleware, (req, res) => {
  try {
    const { reference_id, payment_id } = req.body || {};

    const store = getPaymentStore();

    const payment = store.payments.find(p => {
      if (p.provider !== 'mtn_momo') return false;
      if (payment_id && p.id !== payment_id) return false;
      if (reference_id && p.momo_reference_id !== reference_id) return false;
      return Boolean(payment_id || reference_id);
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found.'
      });
    }

    if (payment.user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'You are not authorized to access this payment.'
      });
    }

    if (payment.status === 'succeeded') {
      const user = store.users.find(u => u.id === payment.user_id);

      return res.json({
        success: true,
        data: {
          status: 'succeeded',
          user: getSafeUser(user)
        }
      });
    }

    const messages = {
      pending: 'Your payment screenshot is awaiting admin review.',
      rejected: payment.rejection_reason
        ? `Your payment was rejected: ${payment.rejection_reason}`
        : 'Your payment was rejected. Please submit a valid screenshot.',
      failed: 'This payment failed.'
    };

    return res.json({
      success: true,
      data: {
        status: payment.status,
        rejection_reason: payment.rejection_reason || null,
        message: messages[payment.status] || 'Awaiting admin review.'
      }
    });

  } catch (err) {
    console.error('[payments] momo-status error:', err);

    return res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// --------------------------------------------------
// USER: MY PAYMENTS
// --------------------------------------------------

router.get('/my-payments', authMiddleware, (req, res) => {
  try {
    const store = getPaymentStore();

    const payments = store.payments
      .filter(p => p.user_id === req.user.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return res.json({ success: true, data: payments });

  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// --------------------------------------------------
// ADMIN: LIST ALL PAYMENTS (WITH USER DETAILS)
// --------------------------------------------------

router.get('/admin/all', authMiddleware, adminOnly, (req, res) => {
  try {
    const store = getPaymentStore();

    const payments = [...store.payments]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(p => {
        const user = store.users.find(u => u.id === p.user_id);
        return {
          ...p,
          user_name: user?.name || 'Unknown user',
          user_email: user?.email || '',
          user_university: user?.university || ''
        };
      });

    return res.json({ success: true, data: payments });

  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// --------------------------------------------------
// ADMIN: APPROVE A MoMo PAYMENT
// --------------------------------------------------

router.post('/admin-confirm/:paymentId', authMiddleware, adminOnly, (req, res) => {
  try {
    const store = getPaymentStore();

    const payment = store.payments.find(p => p.id === req.params.paymentId);

    if (!payment) {
      return res.status(404).json({ success: false, error: 'Payment not found.' });
    }

    if (payment.provider !== 'mtn_momo') {
      return res.status(403).json({
        success: false,
        error: 'Only manual MoMo payments can be confirmed by an administrator.'
      });
    }

    if (payment.status === 'succeeded') {
      return res.status(400).json({ success: false, error: 'Payment already confirmed.' });
    }

    if (payment.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: 'Only pending MoMo payments can be confirmed.'
      });
    }

    if (!payment.screenshot_url) {
      return res.status(400).json({
        success: false,
        error: 'This payment has no screenshot to verify. Ask the student to upload one.'
      });
    }

    const user = activatePremium(
      payment.user_id,
      payment.billing_cycle,
      payment.payment_method || 'momo',
      payment
    );

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    payment.status = 'succeeded';
    payment.completed_at = new Date().toISOString();
    payment.confirmed_by = req.user.id;

    db.save();

    return res.json({ success: true, data: { status: 'succeeded', user } });

  } catch (err) {
    console.error('[payments] admin-confirm error:', err);

    return res.status(500).json({ success: false, error: err.message });
  }
});

// --------------------------------------------------
// ADMIN: REJECT A MoMo PAYMENT
// --------------------------------------------------

router.post('/admin-reject/:paymentId', authMiddleware, adminOnly, (req, res) => {
  try {
    const { reason } = req.body || {};
    const store = getPaymentStore();

    const payment = store.payments.find(p => p.id === req.params.paymentId);

    if (!payment) {
      return res.status(404).json({ success: false, error: 'Payment not found.' });
    }

    if (payment.provider !== 'mtn_momo') {
      return res.status(403).json({
        success: false,
        error: 'Only manual MoMo payments can be rejected by an administrator.'
      });
    }

    if (payment.status === 'succeeded') {
      return res.status(400).json({
        success: false,
        error: 'A confirmed payment cannot be rejected.'
      });
    }

    payment.status = 'rejected';
    payment.rejection_reason = reason || 'Payment screenshot could not be verified.';
    payment.reviewed_by = req.user.id;
    payment.reviewed_at = new Date().toISOString();

    db.save();

    return res.json({
      success: true,
      data: { status: payment.status, reason: payment.rejection_reason }
    });

  } catch (err) {
    console.error('[payments] admin-reject error:', err);

    return res.status(500).json({ success: false, error: err.message });
  }
});

// --------------------------------------------------
// PREMIUM ACTIVATION HELPER
// --------------------------------------------------

function activatePremium(userId, billingCycle, paymentMethod, paymentRecord) {
  const store = getPaymentStore();

  const userIndex = store.users.findIndex(u => u.id === userId);

  if (userIndex === -1) {
    return null;
  }

  // Prevent duplicate activation for the same payment.
  if (
    paymentRecord.premium_activated_at ||
    store.users[userIndex].subscription?.payment_id === paymentRecord.id
  ) {
    return getSafeUser(store.users[userIndex]);
  }

  const isYearly = billingCycle === 'yearly';

  const plan = getPlan(billingCycle);

  if (!plan) {
    throw new Error('Invalid subscription plan.');
  }

  const now = new Date();

  const expiresAt = new Date(
    now.getTime() + (isYearly ? 365 : 30) * 24 * 60 * 60 * 1000
  );

  const txnId = paymentRecord.momo_reference_id
    ? `SHR-MOMO-${String(paymentRecord.momo_reference_id).slice(0, 8).toUpperCase()}`
    : `SHR-MOMO-${Math.floor(100000 + Math.random() * 900000)}`;

  store.users[userIndex].subscription = {
    plan: 'premium',
    status: 'active',

    billing_cycle: isYearly ? 'yearly' : 'monthly',

    amount: plan.amount,
    currency: plan.currency,

    payment_method: paymentMethod,
    provider: paymentRecord.provider || 'mtn_momo',

    phone: paymentRecord.phone || store.users[userIndex].phone || '',

    transaction_id: txnId,
    payment_id: paymentRecord.id,

    upgraded_at: now.toISOString(),
    expires_at: expiresAt.toISOString()
  };

  // Record the subscription as a student expense.
  if (!store.expenses) store.expenses = [];

  // Both monthly and yearly plans are priced in RWF.
  const rwfAmount = Number(plan.amount) || (isYearly ? 50000 : 5000);

  store.expenses.unshift({
    id: uuidv4(),
    user_id: userId,
    amount: rwfAmount,
    category: 'Subscription',
    description: `Student Hub Rwanda Premium (${plan.label}) via MoMo`,
    date: now.toISOString()
  });

  const budget = (store.budgets || []).find(b => b.user_id === userId);

  if (budget && budget.balance >= rwfAmount) {
    budget.balance -= rwfAmount;
  }

  paymentRecord.premium_activated_at = now.toISOString();

  notifyAdmins(store, {
    title: 'New Premium Subscriber',
    message:
      `${store.users[userIndex].name || 'A student'} upgraded to Premium ` +
      `(${plan.amount.toLocaleString()} ${plan.currency} via MoMo).`,
    type: 'success',
    payment_id: paymentRecord.id
  });

  db.save();

  return getSafeUser(store.users[userIndex]);
}

module.exports = router;
