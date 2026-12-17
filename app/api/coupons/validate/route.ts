import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import type { CouponRecord } from '@/lib/types';

const Schema = z.object({
  code: z.string().min(2).max(40),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`coupon-validate:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ valid: false, reason: 'Too many attempts. Please wait a minute.' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = Schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ valid: false, reason: 'Invalid coupon code.' }, { status: 400 });
    }
    const code = parsed.data.code.trim().toUpperCase();
    const snap = await adminDb().collection('coupons').where('code', '==', code).limit(1).get();
    if (snap.empty) {
      return NextResponse.json({ valid: false, reason: 'Coupon not found.' }, { status: 404 });
    }
    const coupon = { id: snap.docs[0].id, ...(snap.docs[0].data() as Omit<CouponRecord, 'id'>) };
    if (!coupon.active) {
      return NextResponse.json({ valid: false, reason: 'Coupon is inactive.' }, { status: 400 });
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      return NextResponse.json({ valid: false, reason: 'Coupon has expired.' }, { status: 400 });
    }
    if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
      return NextResponse.json({ valid: false, reason: 'Coupon usage limit reached.' }, { status: 400 });
    }
    return NextResponse.json({
      valid: true,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
    });
  } catch {
    return NextResponse.json({ valid: false, reason: 'Could not validate coupon.' }, { status: 500 });
  }
}
