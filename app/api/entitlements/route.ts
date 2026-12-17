import { NextResponse } from 'next/server';
import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser, getUserPlanId } from '@/lib/auth-server';
import { getCachedPlans } from '@/lib/data-cache';
import { checkEntitlement } from '@/lib/entitlements';
import { getClientIp } from '@/lib/rate-limit';

const EntitlementCheckSchema = z.object({
  fileSizeBytes: z.number().nonnegative(),
  clipCount: z.number().int().positive(),
  mode: z.enum(['fast', 'accurate']),
  recordUsage: z.boolean().optional(),
});

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function GET() {
  const user = await getSessionUser();
  const plans = await getCachedPlans();
  const planId = user ? await getUserPlanId(user.uid) : 'free';
  const plan = plans.find((p) => p.id === planId) ?? plans[0];

  return NextResponse.json({
    authenticated: Boolean(user),
    planId: plan.id,
    planName: plan.name,
    limits: plan.limits,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = EntitlementCheckSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ allowed: false, reason: 'Invalid entitlement request.' }, { status: 400 });
    }

    const user = await getSessionUser();
    const plans = await getCachedPlans();
    const planId = user ? await getUserPlanId(user.uid) : 'free';
    const plan = plans.find((p) => p.id === planId) ?? plans[0];

    const counterId = `${user ? user.uid : `ip_${getClientIp(request).replace(/[^a-zA-Z0-9]/g, '_')}`}_${todayKey()}`;
    let usedClipsToday = 0;
    let usedSplitsToday = 0;

    try {
      const counterDoc = await adminDb().collection('usageCounters').doc(counterId).get();
      if (counterDoc.exists) {
        const d = counterDoc.data();
        usedClipsToday = Number(d?.clips || 0);
        usedSplitsToday = Number(d?.splits || 0);
      }
    } catch {
      // If Firestore is unconfigured in local dev, proceed with 0 usage
    }

    const result = checkEntitlement(plan.limits, {
      fileSizeBytes: parsed.data.fileSizeBytes,
      clipCount: parsed.data.clipCount,
      mode: parsed.data.mode,
      usedClipsToday,
      usedSplitsToday,
    });

    if (!result.allowed) {
      return NextResponse.json(
        { allowed: false, reason: result.reason, planId: plan.id },
        { status: 403 }
      );
    }

    if (parsed.data.recordUsage) {
      try {
        await adminDb()
          .collection('usageCounters')
          .doc(counterId)
          .set(
            {
              uid: user?.uid || null,
              date: todayKey(),
              clips: FieldValue.increment(parsed.data.clipCount),
              splits: FieldValue.increment(1),
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
      } catch {
        // Non-fatal in local dev without Firestore
      }
    }

    return NextResponse.json({
      allowed: true,
      planId: plan.id,
      limits: plan.limits,
      remainingClipsToday: Math.max(0, plan.limits.dailyClipLimit - usedClipsToday - (parsed.data.recordUsage ? parsed.data.clipCount : 0)),
    });
  } catch {
    return NextResponse.json({ allowed: false, reason: 'Could not verify entitlements.' }, { status: 500 });
  }
}
