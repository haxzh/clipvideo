import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { getSessionUser, SESSION_COOKIE_NAME } from '@/lib/auth-server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const SessionSchema = z.object({
  idToken: z.string().min(20),
  displayName: z.string().max(80).optional(),
});

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({ user });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth-session:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = SessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid authentication payload.' }, { status: 400 });
    }

    const auth = adminAuth();
    const decoded = await auth.verifyIdToken(parsed.data.idToken, true);
    const db = adminDb();
    const userRef = db.collection('users').doc(decoded.uid);
    const existing = await userRef.get();
    const now = new Date().toISOString();

    if (!existing.exists) {
      await userRef.set({
        uid: decoded.uid,
        email: decoded.email || '',
        displayName: parsed.data.displayName || decoded.name || decoded.email?.split('@')[0] || 'Creator',
        photoURL: decoded.picture || null,
        role: decoded.role === 'admin' ? 'admin' : 'user',
        planId: 'free',
        banned: false,
        createdAt: now,
        updatedAt: now,
      });
    } else if (existing.data()?.banned) {
      return NextResponse.json({ error: 'This account has been suspended.' }, { status: 403 });
    } else {
      await userRef.update({ updatedAt: now });
    }

    const sessionCookie = await auth.createSessionCookie(parsed.data.idToken, {
      expiresIn: FIVE_DAYS_MS,
    });

    const res = NextResponse.json({
      ok: true,
      user: {
        uid: decoded.uid,
        email: decoded.email || '',
        displayName: decoded.name || parsed.data.displayName,
        role: decoded.role === 'admin' ? 'admin' : 'user',
        emailVerified: Boolean(decoded.email_verified),
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: FIVE_DAYS_MS / 1000,
    });

    return res;
  } catch (err) {
    console.error('Session creation error:', err);
    return NextResponse.json({ error: 'Authentication failed.' }, { status: 401 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
