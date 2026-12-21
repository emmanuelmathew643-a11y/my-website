const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware } = require('../middleware/auth');
const {
  assignMissingReferralCodes,
  evaluateReferral,
  processQualifiedReferrals,
  getPremiumBonusStatus,
  isPremiumUser,
  QUALIFY_DAYS,
  REWARD_DAYS,
  DAY_MS,
  FREE_SUB_REFERRALS,
  PREMIUM_SUB_REFERRALS
} = require('../utils/referrals');

const router = express.Router();

// Public site used to build the shareable link
const SITE_BASE = process.env.PUBLIC_SITE_URL || 'http://localhost:5173';

// The /simulate-* endpoints let a user fake referral activity and unlock
// rewards without referring anyone, so they are development-only and can never
// run in production.
const ALLOW_SIMULATION =
  process.env.ENABLE_DEV_SIMULATION === 'true' && process.env.NODE_ENV !== 'production';

function simulationGuard(req, res, next) {
  if (!ALLOW_SIMULATION) {
    return res.status(403).json({ success: false, error: 'Referral simulation is disabled.' });
  }
  next();
}

// Hide part of an email so a referrer can recognise their invite without
// exposing the full address of the person they referred.
function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  const head = local.slice(0, 1);
  return `${head}${'*'.repeat(Math.max(local.length - 1, 2))}@${domain}`;
}

// Get the current user's Referrals & Earn dashboard
router.get('/me', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const user = store.users.find((u) => u.id === req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    // Make sure this user can share a code, and grant any rewards now due
    const codesAdded = assignMissingReferralCodes(store);
    const rewarded = processQualifiedReferrals(store);
    if (codesAdded || rewarded.length) db.save();

    const myReferrals = (store.referrals || []).filter((r) => r.referrer_id === user.id);

    const referrals = myReferrals
      .map((r) => {
        const evaluation = evaluateReferral(r, store);
        const referred = evaluation.referred;

        let stepsCompleted = 0;
        if (evaluation.accountCreated) stepsCompleted += 1;
        if (evaluation.usedOneDay) stepsCompleted += 1;
        if (evaluation.hasReferredAnother) stepsCompleted += 1;

        return {
          id: r.id,
          referred_user_id: r.referred_user_id,
          name: referred?.name || 'Student',
          email: referred ? maskEmail(referred.email) : '',
          university: referred?.university || '',
          joined_at: referred?.created_at || r.created_at,
          status: r.status,
          rewarded_at: r.rewarded_at || null,
          reward_days: r.reward_days || REWARD_DAYS,
          reward_type: r.reward_type || null,
          required_sub_referrals: evaluation.requiredSubReferrals,
          criteria: {
            account_created: evaluation.accountCreated,
            used_one_day: evaluation.usedOneDay,
            active_hours: evaluation.activeHours,
            hours_remaining: evaluation.hoursRemaining,
            has_referred_another: evaluation.hasReferredAnother,
            sub_referrals_count: evaluation.subReferralsCount,
            required_sub_referrals: evaluation.requiredSubReferrals,
            steps_completed: stepsCompleted,
            is_qualified: evaluation.isQualified
          }
        };
      })
      .sort((a, b) => new Date(b.joined_at) - new Date(a.joined_at));

    const qualified = referrals.filter((r) => r.status === 'qualified').length;

    // A Premium referrer needs 2 invited friends per referral, a free one needs 1
    const premiumMember = isPremiumUser(user);
    const requiredSubReferrals = premiumMember ? PREMIUM_SUB_REFERRALS : FREE_SUB_REFERRALS;

    // Check if the current user was referred by someone, and their own quest progress
    let myInvitation = null;
    if (user.referred_by) {
      const parentReferrer = (store.users || []).find((u) => u.id === user.referred_by);
      const parentRequired = isPremiumUser(parentReferrer) ? PREMIUM_SUB_REFERRALS : FREE_SUB_REFERRALS;
      const activeMs = Date.now() - new Date(user.created_at).getTime();
      const usedOneDay = activeMs >= QUALIFY_DAYS * DAY_MS || Boolean(user.simulated_1_day_active);
      const mySubReferrals = (store.referrals || []).filter((r) => r.referrer_id === user.id).length;
      myInvitation = {
        referrer_name: parentReferrer ? parentReferrer.name : 'A student',
        university: parentReferrer?.university || '',
        account_created: true,
        used_one_day: usedOneDay,
        has_referred_another: mySubReferrals >= parentRequired,
        my_referrals_count: mySubReferrals,
        required_sub_referrals: parentRequired,
        quest_complete: usedOneDay && mySubReferrals >= parentRequired
      };
    }

    res.json({
      success: true,
      data: {
        referral_code: user.referral_code,
        share_link: `${SITE_BASE}/register?ref=${user.referral_code}`,
        is_premium: premiumMember,
        wallet: {
          balance: user.wallet?.balance || 0,
          currency: user.wallet?.currency || 'RWF'
        },
        premium_goal: getPremiumBonusStatus(user, store),
        stats: {
          total: referrals.length,
          qualified,
          pending: referrals.length - qualified,
          days_earned: qualified * REWARD_DAYS,
          qualify_days: QUALIFY_DAYS,
          reward_days: REWARD_DAYS,
          required_sub_referrals: requiredSubReferrals
        },
        subscription: user.subscription,
        my_invitation: myInvitation,
        referrals
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Validate a referral code (used by the sign-up form)
router.get('/validate/:code', (req, res) => {
  try {
    const store = db.getStore();
    const code = String(req.params.code || '').trim().toUpperCase();
    const referrer = (store.users || []).find((u) => u.referral_code === code);
    if (!referrer) {
      return res.status(404).json({ success: false, error: 'That referral code was not found.' });
    }
    res.json({
      success: true,
      data: { valid: true, referrer_name: referrer.name.split(' ')[0], university: referrer.university }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DEV/TEST SIMULATION: Simulate 1-day website usage for a referred friend or self
router.post('/simulate-day', authMiddleware, simulationGuard, (req, res) => {
  try {
    const { referral_id, user_id } = req.body;
    const store = db.getStore();

    if (referral_id) {
      const ref = (store.referrals || []).find((r) => r.id === referral_id);
      if (ref) {
        ref.simulated_1_day_active = true;
        const referred = (store.users || []).find((u) => u.id === ref.referred_user_id);
        if (referred) referred.simulated_1_day_active = true;
      }
    } else if (user_id) {
      const u = (store.users || []).find((usr) => usr.id === user_id);
      if (u) u.simulated_1_day_active = true;
    } else {
      // default: simulate for the current logged-in user
      const currentUser = (store.users || []).find((usr) => usr.id === req.user.id);
      if (currentUser) currentUser.simulated_1_day_active = true;
    }

    const rewarded = processQualifiedReferrals(store);
    db.save();

    res.json({
      success: true,
      message: '1-Day usage simulated successfully!',
      rewarded_count: rewarded.length
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DEV/TEST SIMULATION: Simulate the referee referring another student
// Creates a simulated student account who used the referee's referral code
router.post('/simulate-sub-referral', authMiddleware, simulationGuard, (req, res) => {
  try {
    const { referral_id } = req.body;
    const store = db.getStore();

    const ref = (store.referrals || []).find((r) => r.id === referral_id);
    if (!ref) {
      return res.status(404).json({ success: false, error: 'Referral not found' });
    }

    const referee = (store.users || []).find((u) => u.id === ref.referred_user_id);
    if (!referee) {
      return res.status(404).json({ success: false, error: 'Referred student not found' });
    }

    // Create a mock third student referred by referee
    const sampleNames = ['Kevine Mutoni', 'Prince Habimana', 'Aline Uwase', 'Fabrice Ndayisaba'];
    const randomName = sampleNames[Math.floor(Math.random() * sampleNames.length)];
    const mockId = uuidv4();
    const newMockUser = {
      id: mockId,
      name: randomName,
      email: `student_${Date.now().toString().slice(-4)}@ur.ac.rw`,
      password: '',
      university: referee.university || 'University of Rwanda',
      program: 'Undergraduate',
      year: 'Y1',
      city: 'Kigali',
      country: 'Rwanda',
      phone: '+250 788 000 000',
      avatar: '',
      status: 'active',
      verification: { type: null, status: 'unverified' },
      subscription: { plan: 'free', status: 'active', upgraded_at: null },
      referral_code: `SHR${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      referred_by: referee.id,
      created_at: new Date().toISOString()
    };
    store.users.push(newMockUser);

    if (!Array.isArray(store.referrals)) store.referrals = [];
    store.referrals.push({
      id: uuidv4(),
      referrer_id: referee.id,
      referred_user_id: mockId,
      code: referee.referral_code,
      status: 'pending',
      created_at: new Date().toISOString()
    });

    const rewarded = processQualifiedReferrals(store);
    db.save();

    res.json({
      success: true,
      message: `${referee.name} has now referred ${randomName}! Condition 3 fulfilled.`,
      rewarded_count: rewarded.length
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
