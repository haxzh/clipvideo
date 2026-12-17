import { cookies } from 'next/headers';
import { adminAuth, adminDb } from './firebase-admin';

export const SESSION_COOKIE_NAME = '__session';

export interface SessionUser {
  uid: string;
  email: string;
  displayName?: string;
  role: 'user' | 'admin';
  emailVerified: boolean;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) return null;

    const decoded = await adminAuth().verifySessionCookie(sessionCookie, true);
    const role = decoded.role === 'admin' ? 'admin' : 'user';
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      displayName: decoded.name || undefined,
      role,
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch {
    return null;
  }
}

export async function getUserPlanId(uid: string): Promise<string> {
  try {
    const subDoc = await adminDb().collection('subscriptions').doc(uid).get();
    if (subDoc.exists) {
      const sub = subDoc.data();
      if (sub?.status === 'active' || sub?.status === 'authenticated' || sub?.status === 'grace_period') {
        return (sub.planId as string) || 'free';
      }
    }
    const userDoc = await adminDb().collection('users').doc(uid).get();
    if (userDoc.exists) {
      return (userDoc.data()?.planId as string) || 'free';
    }
  } catch {
    // fallback
  }
  return 'free';
}
