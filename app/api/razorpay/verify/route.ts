import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { verifyRazorpayPaymentSignature } from '@/lib/security';
import { verifyRazorpaySubscriptionSignature } from '@/lib/razorpay';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const VerifySchema = z.object({
  planId: z.string().min(1).max(40),
  cycle: z.enum(['monthly', 'yearly', 'lifetime']),
  razorpay_payment_id: z.string().min(1).max(80),
  razorpay_signature: z.string().min(1).max(200),
  razorpay_subscription_id: z.string().max(80).optional(),
  razorpay_order_id: z.string().max(80).optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`rz-verify:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'Razorpay secret not configured.' }, { status: 500 });
  }

  try {
    const body = await request.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid verification payload.' }, { status: 400 });
    }

    const d = parsed.data;
    const valid = d.razorpay_subscription_id
      ? verifyRazorpaySubscriptionSignature(
          d.razorpay_payment_id,
          d.razorpay_subscription_id,
          d.razorpay_signature,
          secret
        )
      : d.razorpay_order_id
      ? verifyRazorpayPaymentSignature(
          d.razorpay_order_id,
          d.razorpay_payment_id,
          d.razorpay_signature,
          secret
        )
      : false;

    if (!valid) {
      return NextResponse.json({ error: 'Payment signature verification failed.' }, { status: 400 });
    }

    const db = adminDb();
    const now = new Date().toISOString();

    await db.collection('subscriptions').doc(user.uid).set(
      {
        uid: user.uid,
        planId: d.planId,
        billingCycle: d.cycle,
        status: 'active',
        razorpaySubscriptionId: d.razorpay_subscription_id || null,
        updatedAt: now,
      },
      { merge: true }
    );

    await db.collection('users').doc(user.uid).set(
      { planId: d.planId, updatedAt: now },
      { merge: true }
    );

    return NextResponse.json({ verified: true, planId: d.planId });
  } catch {
    return NextResponse.json({ error: 'Verification error.' }, { status: 500 });
  }
}
