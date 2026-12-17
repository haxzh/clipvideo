import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { verifyRazorpayWebhookSignature } from '@/lib/security';
import { sendTransactionalEmail } from '@/lib/email';
import { formatCurrency } from '@/lib/utils';

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'Webhook secret missing' }, { status: 500 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') || '';
  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const eventId =
      request.headers.get('x-razorpay-event-id') ||
      `${payload.event}_${payload.created_at || Date.now()}`;
    const eventName = String(payload.event || '');

    const db = adminDb();
    const eventRef = db.collection('processedWebhookEvents').doc(eventId);
    const already = await eventRef.get();
    if (already.exists) {
      return NextResponse.json({ ok: true, deduplicated: true });
    }

    const now = new Date().toISOString();
    const subEntity = payload.payload?.subscription?.entity;
    const payEntity = payload.payload?.payment?.entity;
    const refundEntity = payload.payload?.refund?.entity;

    const notes = subEntity?.notes || payEntity?.notes || {};
    const uid = notes.uid as string | undefined;
    const email = (notes.email || payEntity?.email || '') as string;
    const planId = (notes.planId || 'pro') as string;
    const cycle = (notes.cycle || 'monthly') as 'monthly' | 'yearly' | 'lifetime';

    if (eventName === 'subscription.activated' || eventName === 'subscription.charged') {
      if (uid) {
        const periodEnd = subEntity?.current_end
          ? new Date(subEntity.current_end * 1000).toISOString()
          : undefined;
        await db.collection('subscriptions').doc(uid).set(
          {
            uid,
            planId,
            billingCycle: cycle,
            status: 'active',
            razorpaySubscriptionId: subEntity?.id || null,
            razorpayPlanId: subEntity?.plan_id || null,
            currentPeriodEnd: periodEnd,
            graceUntil: null,
            cancelAtPeriodEnd: false,
            updatedAt: now,
          },
          { merge: true }
        );
        await db.collection('users').doc(uid).set({ planId, updatedAt: now }, { merge: true });
      }
    }

    if (eventName === 'payment.captured' && payEntity) {
      const amountMajor = Math.round((payEntity.amount || 0) / 100);
      const currency = payEntity.currency || 'INR';
      const invoiceNumber = `CUT-${new Date().getFullYear()}-${String(payEntity.id).slice(-6).toUpperCase()}`;

      await db.collection('payments').doc(payEntity.id).set(
        {
          id: payEntity.id,
          uid: uid || 'unknown',
          email,
          planId,
          razorpayPaymentId: payEntity.id,
          razorpaySubscriptionId: payEntity.subscription_id || null,
          razorpayOrderId: payEntity.order_id || null,
          amount: amountMajor,
          currency,
          method: payEntity.method || 'card',
          status: 'captured',
          invoiceNumber,
          createdAt: now,
        },
        { merge: true }
      );

      if (email) {
        await sendTransactionalEmail({
          to: email,
          kind: 'payment_success',
          planName: planId,
          amountLabel: formatCurrency(amountMajor, currency),
          invoiceNumber,
        });
      }
    }

    if (eventName === 'payment.failed' && payEntity) {
      const amountMajor = Math.round((payEntity.amount || 0) / 100);
      const graceUntil = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      if (uid) {
        await db.collection('subscriptions').doc(uid).set(
          { status: 'grace_period', graceUntil, updatedAt: now },
          { merge: true }
        );
      }
      await db.collection('payments').doc(payEntity.id).set(
        {
          id: payEntity.id,
          uid: uid || 'unknown',
          email,
          planId,
          razorpayPaymentId: payEntity.id,
          amount: amountMajor,
          currency: payEntity.currency || 'INR',
          method: payEntity.method || 'card',
          status: 'failed',
          createdAt: now,
        },
        { merge: true }
      );
      if (email) {
        await sendTransactionalEmail({
          to: email,
          kind: 'payment_failed',
          amountLabel: formatCurrency(amountMajor, payEntity.currency || 'INR'),
        });
      }
    }

    if (
      eventName === 'subscription.halted' ||
      eventName === 'subscription.cancelled' ||
      eventName === 'subscription.completed'
    ) {
      const newStatus =
        eventName === 'subscription.halted'
          ? 'halted'
          : eventName === 'subscription.cancelled'
          ? 'cancelled'
          : 'completed';
      if (uid) {
        await db.collection('subscriptions').doc(uid).set(
          { status: newStatus, updatedAt: now },
          { merge: true }
        );
        await db.collection('users').doc(uid).set({ planId: 'free', updatedAt: now }, { merge: true });
      }
    }

    if (eventName === 'refund.processed' && refundEntity) {
      const paymentId = refundEntity.payment_id;
      if (paymentId) {
        await db.collection('payments').doc(paymentId).set(
          { status: 'refunded' },
          { merge: true }
        );
      }
      if (email) {
        await sendTransactionalEmail({
          to: email,
          kind: 'refund',
          amountLabel: formatCurrency(Math.round((refundEntity.amount || 0) / 100), 'INR'),
        });
      }
    }

    await eventRef.set({
      event: eventName,
      processedAt: now,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Webhook processing error:', err);
    return NextResponse.json({ error: 'Webhook error' }, { status: 500 });
  }
}
