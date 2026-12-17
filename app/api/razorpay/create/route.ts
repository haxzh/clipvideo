import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { getCachedPlans } from '@/lib/data-cache';
import {
  applyCouponDiscount,
  createImmutableRazorpayPlan,
  getRazorpayClient,
} from '@/lib/razorpay';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import type { CouponRecord } from '@/lib/types';

const CreateSchema = z.object({
  planId: z.string().min(1),
  cycle: z.enum(['monthly', 'yearly', 'lifetime']),
  couponCode: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`rz-create:${getClientIp(request)}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many checkout requests.' }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Please log in to upgrade.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = CreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid checkout request.' }, { status: 400 });
    }

    const plans = await getCachedPlans();
    const plan = plans.find((p) => p.id === parsed.data.planId);
    if (!plan) {
      return NextResponse.json({ error: 'Selected plan not found.' }, { status: 404 });
    }

    const rz = getRazorpayClient();
    const db = adminDb();

    // Optional coupon lookup
    let coupon: CouponRecord | null = null;
    if (parsed.data.couponCode?.trim()) {
      const code = parsed.data.couponCode.trim().toUpperCase();
      const cSnap = await db.collection('coupons').where('code', '==', code).limit(1).get();
      if (!cSnap.empty) {
        coupon = { id: cSnap.docs[0].id, ...(cSnap.docs[0].data() as Omit<CouponRecord, 'id'>) };
      }
    }

    if (parsed.data.cycle === 'lifetime') {
      const baseAmount = plan.lifetimePrice || plan.yearlyPrice * 2;
      const { finalAmountMajor, discountMajor } = applyCouponDiscount(baseAmount, coupon);
      const order = await rz.orders.create({
        amount: Math.round(finalAmountMajor * 100),
        currency: plan.currency || 'INR',
        receipt: `cutline_${user.uid.slice(0, 8)}_${Date.now()}`,
        notes: {
          uid: user.uid,
          email: user.email,
          planId: plan.id,
          cycle: 'lifetime',
          couponCode: coupon?.code || '',
        },
      });
      return NextResponse.json({
        mode: 'order',
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        discountMajor,
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID,
      });
    }

    const cycle = parsed.data.cycle;
    const baseAmount = cycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    if (baseAmount <= 0) {
      return NextResponse.json({ error: 'Cannot checkout a free plan.' }, { status: 400 });
    }

    let rzPlanId =
      cycle === 'yearly' ? plan.razorpayYearlyPlanId : plan.razorpayMonthlyPlanId;

    if (!rzPlanId) {
      rzPlanId = await createImmutableRazorpayPlan({
        name: plan.name,
        description: plan.tagline,
        amountMajor: baseAmount,
        currency: plan.currency || 'INR',
        cycle,
      });
      await db
        .collection('plans')
        .doc(plan.id)
        .set(
          cycle === 'yearly'
            ? { razorpayYearlyPlanId: rzPlanId }
            : { razorpayMonthlyPlanId: rzPlanId },
          { merge: true }
        );
    }

    const subscription = await rz.subscriptions.create({
      plan_id: rzPlanId,
      total_count: cycle === 'yearly' ? 10 : 120,
      customer_notify: 1,
      notes: {
        uid: user.uid,
        email: user.email,
        planId: plan.id,
        cycle,
        couponCode: coupon?.code || '',
      },
    });

    return NextResponse.json({
      mode: 'subscription',
      subscriptionId: subscription.id,
      amount: Math.round(baseAmount * 100),
      currency: plan.currency || 'INR',
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('Razorpay create error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to start Razorpay checkout.' },
      { status: 500 }
    );
  }
}
