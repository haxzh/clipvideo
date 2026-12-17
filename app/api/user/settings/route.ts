import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { getSessionUser, SESSION_COOKIE_NAME } from '@/lib/auth-server';

const UpdateSchema = z.object({
  displayName: z.string().min(1).max(80),
  gstin: z.string().max(20).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = adminDb();
  const [userDoc, subDoc, paySnap] = await Promise.all([
    db.collection('users').doc(user.uid).get(),
    db.collection('subscriptions').doc(user.uid).get(),
    db.collection('payments').where('uid', '==', user.uid).get(),
  ]);

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    profile: userDoc.data() || null,
    subscription: subDoc.data() || null,
    payments: paySnap.docs.map((d) => d.data()),
  });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid profile data.' }, { status: 400 });
  }

  await adminDb()
    .collection('users')
    .doc(user.uid)
    .set(
      {
        displayName: parsed.data.displayName.trim(),
        gstin: parsed.data.gstin?.trim().toUpperCase() || '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

  await adminAuth().updateUser(user.uid, { displayName: parsed.data.displayName.trim() }).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = adminDb();
  await Promise.all([
    db.collection('users').doc(user.uid).delete().catch(() => undefined),
    db.collection('subscriptions').doc(user.uid).delete().catch(() => undefined),
    adminAuth().deleteUser(user.uid).catch(() => undefined),
  ]);

  const res = NextResponse.json({ deleted: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', { path: '/', maxAge: 0 });
  return res;
}
