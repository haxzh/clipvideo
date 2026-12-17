import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import type { CouponRecord, PlanRecord } from './types';

export function getRazorpayClient(): Razorpay {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error('Razorpay credentials are not configured.');
  }
  return new Razorpay({ key_id, key_secret });
}

export function verifyRazorpaySubscriptionSignature(
  paymentId: string,
  subscriptionId: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${paymentId}|${subscriptionId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function createImmutableRazorpayPlan(params: {
  name: string;
  description: string;
  amountMajor: number;
  currency: string;
  cycle: 'monthly' | 'yearly';
}): Promise<string> {
  const rz = getRazorpayClient();
  const created = await rz.plans.create({
    period: params.cycle,
    interval: 1,
    item: {
      name: `Cutline ${params.name} (${params.cycle})`,
      amount: Math.round(params.amountMajor * 100),
      currency: params.currency || 'INR',
      description: params.description.slice(0, 200),
    },
  });
  return created.id;
}

export function applyCouponDiscount(
  amountMajor: number,
  coupon: CouponRecord | null | undefined
): { finalAmountMajor: number; discountMajor: number } {
  if (!coupon || !coupon.active) {
    return { finalAmountMajor: amountMajor, discountMajor: 0 };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { finalAmountMajor: amountMajor, discountMajor: 0 };
  }
  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
    return { finalAmountMajor: amountMajor, discountMajor: 0 };
  }

  let discount = 0;
  if (coupon.type === 'percent') {
    discount = Math.round((amountMajor * Math.min(100, Math.max(0, coupon.value))) / 100);
  } else {
    discount = Math.min(amountMajor, Math.max(0, coupon.value));
  }
  return {
    finalAmountMajor: Math.max(1, amountMajor - discount),
    discountMajor: discount,
  };
}

export function planNeedsNewRazorpayPlan(
  existing: PlanRecord,
  nextMonthly: number,
  nextYearly: number,
  nextCurrency: string
): { monthlyChanged: boolean; yearlyChanged: boolean } {
  return {
    monthlyChanged:
      nextMonthly > 0 &&
      (existing.monthlyPrice !== nextMonthly ||
        existing.currency !== nextCurrency ||
        !existing.razorpayMonthlyPlanId),
    yearlyChanged:
      nextYearly > 0 &&
      (existing.yearlyPrice !== nextYearly ||
        existing.currency !== nextCurrency ||
        !existing.razorpayYearlyPlanId),
  };
}
