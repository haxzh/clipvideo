import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase-admin';
import { getSessionUser } from '@/lib/auth-server';
import { writeAuditLog } from '@/lib/admin-audit';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const ContentUpdateSchema = z.object({
  siteSettings: z
    .object({
      siteName: z.string().min(1).max(60),
      tagline: z.string().max(160).optional(),
      announcementBanner: z.string().max(300),
      announcementEnabled: z.boolean(),
      maintenanceMode: z.boolean(),
      supportEmail: z.string().email(),
      statsCreators: z.string().max(40).optional(),
      statsClipsExported: z.string().max(40).optional(),
      statsAvgSpeed: z.string().max(40).optional(),
    })
    .optional(),
  faqs: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        question: z.string().min(3).max(300),
        answer: z.string().min(3).max(2000),
        category: z.enum(['general', 'privacy', 'billing', 'technical']),
        order: z.number().int().nonnegative(),
      })
    )
    .optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`admin-content:${getClientIp(request)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const actor = await getSessionUser();
  if (!actor || actor.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = ContentUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid content payload' }, { status: 400 });
    }

    const db = adminDb();
    if (parsed.data.siteSettings) {
      await db.collection('siteSettings').doc('global').set(parsed.data.siteSettings, { merge: true });
      await writeAuditLog({
        actorId: actor.uid,
        actorEmail: actor.email,
        action: 'settings.updated',
        targetType: 'siteSettings',
        targetId: 'global',
        after: parsed.data.siteSettings,
      });
    }

    if (parsed.data.faqs?.length) {
      const batch = db.batch();
      for (const f of parsed.data.faqs) {
        batch.set(db.collection('faqs').doc(f.id), f, { merge: true });
      }
      await batch.commit();
    }

    revalidateTag('content');
    revalidateTag('siteSettings');
    revalidateTag('faqs');
    revalidateTag('testimonials');

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to update content' }, { status: 500 });
  }
}
