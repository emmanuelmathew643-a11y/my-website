const { v4: uuidv4 } = require('uuid');

// Alphabet excludes easily confused characters (0/O, 1/I, etc.)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Qualification criteria for a FREE referrer:
// 1. Referred friend creates an account with the referral code.
// 2. Referred friend uses the website for 1 day (active >= 1 day).
// 3. Referred friend also refers the website to at least 1 other person.
// Reward: Referrer gets 3 days of Premium for free!
const QUALIFY_DAYS = 1;
const REWARD_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

// Qualification criteria for a PREMIUM referrer (replaces the free-tier reward):
// 1-3. Same per-referral steps, but each referred friend must invite 2 people.
// 4. Once 6 referrals qualify this way, the member earns a one-time cash bonus.
const FREE_SUB_REFERRALS = 1;
const PREMIUM_SUB_REFERRALS = 2;
const PREMIUM_REFERRAL_TARGET = 6;
const PREMIUM_BONUS_RWF = 1000;

// A member is treated as Premium whenever their plan is active as premium.
function isPremiumUser(user) {
  return user?.subscription?.plan === 'premium';
}

function pushAdminNotification(store, { title, message, type = 'info' }) {
  if (!Array.isArray(store.admin_notifications)) store.admin_notifications = [];
  store.admin_notifications.unshift({
    id: uuidv4(),
    title,
    message,
    type,
    read: false,
    created_at: new Date().toISOString()
  });
}

function generateReferralCode(usedCodes = new Set()) {
  let code;
  do {
    code = 'SHR';
    for (let i = 0; i < 5; i += 1) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
  } while (usedCodes.has(code));
  usedCodes.add(code);
  return code;
}

// Ensure every user has a unique, shareable referral code.
function assignMissingReferralCodes(store) {
  if (!Array.isArray(store.users)) return false;
  const used = new Set(store.users.map((u) => u.referral_code).filter(Boolean));
  let changed = false;
  store.users.forEach((user) => {
    if (!user.referral_code) {
      user.referral_code = generateReferralCode(used);
      changed = true;
    }
  });
  return changed;
}

// Check detailed criteria for a referral
function evaluateReferral(ref, store) {
  const now = Date.now();
  const referred = (store.users || []).find((u) => u.id === ref.referred_user_id);
  const referrer = (store.users || []).find((u) => u.id === ref.referrer_id);

  if (!referred || !referrer) {
    return {
      isValid: false,
      accountCreated: false,
      usedOneDay: false,
      hasReferredAnother: false,
      subReferralsCount: 0,
      requiredSubReferrals: FREE_SUB_REFERRALS,
      premiumReferrer: false,
      activeHours: 0,
      hoursRemaining: 24,
      isQualified: false
    };
  }

  const premiumReferrer = isPremiumUser(referrer);
  const requiredSubReferrals = premiumReferrer ? PREMIUM_SUB_REFERRALS : FREE_SUB_REFERRALS;

  const accountCreated = true;
  const createdTime = new Date(referred.created_at).getTime();
  const activeMs = now - createdTime;
  const activeHours = Math.max(0, Math.floor(activeMs / (60 * 60 * 1000)));

  // 1-Day website usage criterion:
  // True if account is at least 24 hours old OR marked active across 1 day OR simulated in testing
  const usedOneDay = activeMs >= QUALIFY_DAYS * DAY_MS || Boolean(referred.simulated_1_day_active) || Boolean(ref.simulated_1_day_active);
  const hoursRemaining = usedOneDay ? 0 : Math.max(0, 24 - activeHours);

  // Third criterion: the referred friend must also refer the website to other people.
  // Free referrers need 1 invite, while Premium referrers need 2.
  const subReferrals = (store.referrals || []).filter((r) => r.referrer_id === referred.id);
  const subReferralsCount = subReferrals.length;
  const hasReferredAnother = subReferralsCount >= requiredSubReferrals;

  const isQualified = accountCreated && usedOneDay && hasReferredAnother;

  return {
    isValid: true,
    referrer,
    referred,
    accountCreated,
    usedOneDay,
    hasReferredAnother,
    subReferralsCount,
    requiredSubReferrals,
    premiumReferrer,
    activeHours,
    hoursRemaining,
    isQualified
  };
}

// Award 3 days of Premium to a referrer (stacks on top of existing premium or activates new)
function grantPremiumReward(referrer, days = REWARD_DAYS) {
  const now = Date.now();
  const currentExpiry = referrer.subscription?.expires_at
    ? new Date(referrer.subscription.expires_at).getTime()
    : 0;
  const base = currentExpiry > now ? currentExpiry : now;

  referrer.subscription = {
    ...(referrer.subscription || {}),
    plan: 'premium',
    status: 'active',
    payment_method: 'referral_reward',
    upgraded_at: referrer.subscription?.upgraded_at || new Date().toISOString(),
    expires_at: new Date(base + days * DAY_MS).toISOString()
  };
}

// Promote pending referrals to "qualified" once all per-referral criteria are
// satisfied (account created + 1 day of use + N invited friends, where N is 1
// for free members and 2 for Premium members).
//
// Reward:
// - Free members: 3 days of Premium per qualified referral.
// - Premium members: no more free days. Instead, once 6 referrals qualify they
//   receive a one-time 1,000 RWF bonus credited to their in-app wallet.
function processQualifiedReferrals(store) {
  if (!Array.isArray(store.referrals)) return [];
  const rewarded = [];
  const affectedReferrerIds = new Set();

  store.referrals.forEach((ref) => {
    if (ref.status !== 'pending') return;

    const evaluation = evaluateReferral(ref, store);
    if (!evaluation.isQualified) return;

    const { referrer, referred, premiumReferrer, requiredSubReferrals } = evaluation;

    ref.status = 'qualified';
    ref.qualified_at = new Date().toISOString();
    ref.rewarded_at = ref.qualified_at;
    ref.required_sub_referrals = requiredSubReferrals;

    if (premiumReferrer) {
      // Premium members work toward the cash bonus instead of free Premium days.
      ref.reward_type = 'premium_bonus';
      ref.reward_days = 0;

      pushAdminNotification(store, {
        title: 'Premium referral milestone completed',
        message: `${referrer.name} completed a Premium referral: ${referred.name} stayed active for 1 day and invited ${requiredSubReferrals} students.`
      });
    } else {
      grantPremiumReward(referrer, REWARD_DAYS);
      ref.reward_type = 'premium_days';
      ref.reward_days = REWARD_DAYS;

      pushAdminNotification(store, {
        title: 'Referral reward granted',
        message: `${referrer.name} earned ${REWARD_DAYS} days of Premium! Their referred friend ${referred.name} used the website for 1 day and referred another student.`,
        type: 'success'
      });
    }

    affectedReferrerIds.add(ref.referrer_id);
    rewarded.push(ref);
  });

  // Award the one-time Premium cash bonus once enough referrals qualify.
  affectedReferrerIds.forEach((referrerId) => {
    const user = (store.users || []).find((u) => u.id === referrerId);
    if (!user || !isPremiumUser(user) || user.referral_bonus_paid) return;

    const qualifiedPremiumReferrals = store.referrals.filter(
      (r) => r.referrer_id === user.id && r.status === 'qualified' && r.reward_type === 'premium_bonus'
    ).length;

    if (qualifiedPremiumReferrals >= PREMIUM_REFERRAL_TARGET) {
      user.wallet = {
        ...(user.wallet || {}),
        balance: (user.wallet?.balance || 0) + PREMIUM_BONUS_RWF,
        currency: 'RWF',
        updated_at: new Date().toISOString()
      };
      user.referral_bonus_paid = true;
      user.referral_bonus_paid_at = new Date().toISOString();

      pushAdminNotification(store, {
        title: 'Premium referral bonus earned',
        message: `${user.name} completed the Premium referral goal (${PREMIUM_REFERRAL_TARGET} referrals) and earned ${PREMIUM_BONUS_RWF.toLocaleString()} RWF.`,
        type: 'success'
      });
    }
  });

  return rewarded;
}

// Count a member's qualified Premium referrals and their bonus progress.
function getPremiumBonusStatus(user, store) {
  const qualifiedCount = (store.referrals || []).filter(
    (r) => r.referrer_id === user.id && r.status === 'qualified' && r.reward_type === 'premium_bonus'
  ).length;

  return {
    required_referrals: PREMIUM_REFERRAL_TARGET,
    required_sub_referrals: PREMIUM_SUB_REFERRALS,
    bonus_rwf: PREMIUM_BONUS_RWF,
    qualified_count: qualifiedCount,
    achieved: qualifiedCount >= PREMIUM_REFERRAL_TARGET,
    paid: Boolean(user.referral_bonus_paid),
    paid_at: user.referral_bonus_paid_at || null
  };
}

module.exports = {
  generateReferralCode,
  assignMissingReferralCodes,
  evaluateReferral,
  grantPremiumReward,
  processQualifiedReferrals,
  getPremiumBonusStatus,
  isPremiumUser,
  QUALIFY_DAYS,
  REWARD_DAYS,
  DAY_MS,
  FREE_SUB_REFERRALS,
  PREMIUM_SUB_REFERRALS,
  PREMIUM_REFERRAL_TARGET,
  PREMIUM_BONUS_RWF
};
