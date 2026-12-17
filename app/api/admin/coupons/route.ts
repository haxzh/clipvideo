import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { writeAuditLog } from '@/lib/admin-audit';

const CouponSchema = z.object({
  code: z.string().min(2).max(30),
  type: z.enum(['percent', 'flat']),
  value: z.number().positive(),
  maxUses: z.number().int().nonnegative().default(100),
  expiresAt: z.string().nullable().optional(),
  active: z.boolean().default(true),
});

export async function GET() {
  const actor = await getSessionUser();
  if (!actor || actor.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const snap = await adminDb().collection('coupons').limit(100).get();
  return NextResponse.json({ coupons: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
}

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor || actor.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = CouponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid coupon data' }, { status: 400 });
  }

  const code = parsed.data.code.trim().toUpperCase();
  const docData = {
    ...parsed.data,
    code,
    usedCount: 0,
    createdAt: new Date().toISOString(),
  };

  await adminDb().collection('coupons').doc(code).set(docData, { merge: true });
  await writeAuditLog({
    actorId: actor.uid,
    actorEmail: actor.email,
    action: 'coupon.saved',
    targetType: 'coupon',
    targetId: code,
    after: docData,
  });

  return NextResponse.json({ ok: true, coupon: { id: code, ...docData } });
}
