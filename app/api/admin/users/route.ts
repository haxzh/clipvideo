import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { writeAuditLog } from '@/lib/admin-audit';

const PatchUserSchema = z.object({
  uid: z.string().min(1),
  action: z.enum(['set_plan', 'ban', 'unban', 'promote_admin', 'demote_user']),
  planId: z.string().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const snap = await adminDb().collection('users').limit(200).get();
  const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const actor = await getSessionUser();
  if (!actor || actor.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = PatchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid user update' }, { status: 400 });
  }

  const { uid, action, planId } = parsed.data;
  const db = adminDb();
  const auth = adminAuth();
  const now = new Date().toISOString();

  if (action === 'set_plan' && planId) {
    await db.collection('users').doc(uid).set({ planId, updatedAt: now }, { merge: true });
    await db.collection('subscriptions').doc(uid).set(
      {
        uid,
        planId,
        billingCycle: 'manual',
        status: planId === 'free' ? 'cancelled' : 'active',
        updatedAt: now,
      },
      { merge: true }
    );
  } else if (action === 'ban') {
    await db.collection('users').doc(uid).set({ banned: true, updatedAt: now }, { merge: true });
    await auth.updateUser(uid, { disabled: true }).catch(() => undefined);
  } else if (action === 'unban') {
    await db.collection('users').doc(uid).set({ banned: false, updatedAt: now }, { merge: true });
    await auth.updateUser(uid, { disabled: false }).catch(() => undefined);
  } else if (action === 'promote_admin') {
    await db.collection('users').doc(uid).set({ role: 'admin', updatedAt: now }, { merge: true });
    await auth.setCustomUserClaims(uid, { role: 'admin' });
  } else if (action === 'demote_user') {
    await db.collection('users').doc(uid).set({ role: 'user', updatedAt: now }, { merge: true });
    await auth.setCustomUserClaims(uid, { role: 'user' });
  }

  await writeAuditLog({
    actorId: actor.uid,
    actorEmail: actor.email,
    action: `user.${action}`,
    targetType: 'user',
    targetId: uid,
    after: { planId },
  });

  return NextResponse.json({ ok: true });
}
