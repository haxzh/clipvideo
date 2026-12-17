const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');

// 1. Razorpay subscription & webhook signature verification
function verifySubscriptionSig(paymentId, subscriptionId, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${paymentId}|${subscriptionId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// 2. Entitlement logic matching lib/entitlements.ts
function checkEntitlement(plan, input) {
  if (input.fileSizeBytes > plan.maxFileSizeBytes) {
    return { allowed: false, reason: 'This file exceeds your plan file-size limit.' };
  }
  const usedClips = input.usedClipsToday ?? 0;
  if (usedClips + input.clipCount > plan.dailyClipLimit) {
    return { allowed: false, reason: 'This split exceeds your daily clip limit.' };
  }
  if (typeof plan.dailySplitLimit === 'number' && typeof input.usedSplitsToday === 'number' && input.usedSplitsToday + 1 > plan.dailySplitLimit) {
    return { allowed: false, reason: 'You have reached your daily split limit.' };
  }
  if (!plan.modes.includes(input.mode)) {
    return { allowed: false, reason: 'Accurate cut is not included in your plan.' };
  }
  return { allowed: true, reason: null };
}

// 3. Price change -> new immutable Razorpay plan detection
function planNeedsNewRazorpayPlan(existing, nextMonthly, nextYearly, nextCurrency) {
  return {
    monthlyChanged: nextMonthly > 0 && (existing.monthlyPrice !== nextMonthly || existing.currency !== nextCurrency || !existing.razorpayMonthlyPlanId),
    yearlyChanged: nextYearly > 0 && (existing.yearlyPrice !== nextYearly || existing.currency !== nextCurrency || !existing.razorpayYearlyPlanId),
  };
}

test('verifies Razorpay subscription signature with timing-safe comparison', () => {
  const sig = crypto.createHmac('sha256', 'rzp_secret').update('pay_99|sub_42').digest('hex');
  assert.equal(verifySubscriptionSig('pay_99', 'sub_42', sig, 'rzp_secret'), true);
  assert.equal(verifySubscriptionSig('pay_99', 'sub_42', 'tampered', 'rzp_secret'), false);
});

test('enforces free vs pro entitlements accurately', () => {
  const free = { maxFileSizeBytes: 300 * 1024 * 1024, dailyClipLimit: 15, dailySplitLimit: 3, modes: ['fast'] };
  assert.equal(checkEntitlement(free, { fileSizeBytes: 500 * 1024 * 1024, clipCount: 2, mode: 'fast' }).allowed, false);
  assert.equal(checkEntitlement(free, { fileSizeBytes: 50 * 1024 * 1024, clipCount: 5, mode: 'accurate' }).allowed, false);
  assert.equal(checkEntitlement(free, { fileSizeBytes: 50 * 1024 * 1024, clipCount: 5, mode: 'fast', usedClipsToday: 12 }).allowed, false);
  assert.equal(checkEntitlement(free, { fileSizeBytes: 50 * 1024 * 1024, clipCount: 5, mode: 'fast', usedClipsToday: 5, usedSplitsToday: 1 }).allowed, true);
});

test('detects price changes to mint new immutable Razorpay plans', () => {
  const existing = {
    monthlyPrice: 299,
    yearlyPrice: 2399,
    currency: 'INR',
    razorpayMonthlyPlanId: 'plan_m1',
    razorpayYearlyPlanId: 'plan_y1',
  };
  assert.deepEqual(planNeedsNewRazorpayPlan(existing, 299, 2399, 'INR'), {
    monthlyChanged: false,
    yearlyChanged: false,
  });
  assert.deepEqual(planNeedsNewRazorpayPlan(existing, 349, 2399, 'INR'), {
    monthlyChanged: true,
    yearlyChanged: false,
  });
  assert.deepEqual(planNeedsNewRazorpayPlan(existing, 349, 2799, 'INR'), {
    monthlyChanged: true,
    yearlyChanged: true,
  });
});
