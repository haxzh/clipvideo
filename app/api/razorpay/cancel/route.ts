import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { getRazorpayClient } from '@/lib/razorpay';
import { sendTransactionalEmail } from '@/lib/email';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const rl = checkRateLimit(`rz-cancel:${getClientIp(request)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const db = adminDb();
    const subDoc = await db.collection('subscriptions').doc(user.uid).get();
    if (!subDoc.exists) {
      return NextResponse.json({ error: 'No active subscription found.' }, { status: 404 });
    }

    const sub = subDoc.data();
    const rzSubId = sub?.razorpaySubscriptionId as string | undefined;
    if (rzSubId) {
      const rz = getRazorpayClient();
      await rz.subscriptions.cancel(rzSubId, true);
    }

    await db.collection('subscriptions').doc(user.uid).set(
      {
        cancelAtPeriodEnd: true,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    await sendTransactionalEmail({
      to: user.email,
      kind: 'cancellation',
      name: user.displayName,
      planName: sub?.planId || 'Pro',
    });

    return NextResponse.json({ cancelled: true });
  } catch {
    return NextResponse.json({ error: 'Could not cancel subscription.' }, { status: 500 });
  }
}
