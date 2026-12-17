import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { getCachedAllPlansAdmin } from '@/lib/data-cache';
import { createImmutableRazorpayPlan, planNeedsNewRazorpayPlan } from '@/lib/razorpay';
import { writeAuditLog } from '@/lib/admin-audit';
import type { PlanRecord } from '@/lib/types';

const PlanUpsertSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(60),
  tagline: z.string().max(180),
  currency: z.string().min(3).max(5).default('INR'),
  monthlyPrice: z.number().nonnegative(),
  yearlyPrice: z.number().nonnegative(),
  badge: z.string().max(30).nullable().optional(),
  features: z.array(z.string()),
  limits: z.object({
    maxFileSizeBytes: z.number().positive(),
    dailyClipLimit: z.number().int().positive(),
    dailySplitLimit: z.number().int().positive(),
    modes: z.array(z.enum(['fast', 'accurate'])),
    batchQueue: z.boolean(),
    customClipLength: z.boolean(),
    presetsLimit: z.number().int().positive(),
    teamSeats: z.number().int().positive(),
  }),
  order: z.number().int().default(1),
  visible: z.boolean().default(true),
  isDefaultFree: z.boolean().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const plans = await getCachedAllPlansAdmin();
  return NextResponse.json({ plans });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = PlanUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid plan fields', issues: parsed.error.issues }, { status: 400 });
    }

    const input = parsed.data;
    const db = adminDb();
    const ref = db.collection('plans').doc(input.id);
    const existingSnap = await ref.get();
    const existing = existingSnap.exists ? (existingSnap.data() as PlanRecord) : null;

    let razorpayMonthlyPlanId = existing?.razorpayMonthlyPlanId ?? null;
    let razorpayYearlyPlanId = existing?.razorpayYearlyPlanId ?? null;

    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      const checks = existing
        ? planNeedsNewRazorpayPlan(existing, input.monthlyPrice, input.yearlyPrice, input.currency)
        : {
            monthlyChanged: input.monthlyPrice > 0,
            yearlyChanged: input.yearlyPrice > 0,
          };

      if (checks.monthlyChanged) {
        razorpayMonthlyPlanId = await createImmutableRazorpayPlan({
          name: input.name,
          description: input.tagline,
          amountMajor: input.monthlyPrice,
          currency: input.currency,
          cycle: 'monthly',
        });
      }
      if (checks.yearlyChanged) {
        razorpayYearlyPlanId = await createImmutableRazorpayPlan({
          name: input.name,
          description: input.tagline,
          amountMajor: input.yearlyPrice,
          currency: input.currency,
          cycle: 'yearly',
        });
      }
    }

    const now = new Date().toISOString();
    const nextDoc = {
      ...input,
      razorpayMonthlyPlanId,
      razorpayYearlyPlanId,
      updatedAt: now,
    };

    await ref.set(nextDoc, { merge: true });
    await writeAuditLog({
      actorId: user.uid,
      actorEmail: user.email,
      action: existing ? 'plan.updated' : 'plan.created',
      targetType: 'plan',
      targetId: input.id,
      before: existing ? { monthlyPrice: existing.monthlyPrice, yearlyPrice: existing.yearlyPrice } : null,
      after: { monthlyPrice: input.monthlyPrice, yearlyPrice: input.yearlyPrice },
    });

    revalidateTag('plans');

    return NextResponse.json({
      ok: true,
      plan: nextDoc,
      razorpaySynced: Boolean(razorpayMonthlyPlanId || razorpayYearlyPlanId),
    });
  } catch (err) {
    console.error('Admin plan save error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save plan' },
      { status: 500 }
    );
  }
}
