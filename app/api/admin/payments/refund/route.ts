import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { getRazorpayClient } from '@/lib/razorpay';
import { writeAuditLog } from '@/lib/admin-audit';
import { sendTransactionalEmail } from '@/lib/email';
import { formatCurrency } from '@/lib/utils';

const RefundSchema = z.object({
  paymentId: z.string().min(1),
});

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor || actor.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = RefundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payment ID' }, { status: 400 });
    }

    const db = adminDb();
    const payRef = db.collection('payments').doc(parsed.data.paymentId);
    const payDoc = await payRef.get();
    if (!payDoc.exists) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }
    const pay = payDoc.data()!;
    if (pay.status === 'refunded') {
      return NextResponse.json({ error: 'Payment already refunded' }, { status: 400 });
    }

    const rz = getRazorpayClient();
    await rz.payments.refund(pay.razorpayPaymentId, {
      amount: Math.round(Number(pay.amount) * 100),
      notes: { refundedBy: actor.email },
    });

    await payRef.set({ status: 'refunded' }, { merge: true });
    await writeAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      action: 'payment.refunded',
      targetType: 'payment',
      targetId: parsed.data.paymentId,
      after: { amount: pay.amount },
    });

    if (pay.email) {
      await sendTransactionalEmail({
        to: pay.email,
        kind: 'refund',
        amountLabel: formatCurrency(Number(pay.amount), pay.currency || 'INR'),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Refund error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Refund failed' },
      { status: 500 }
    );
  }
}
