import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function serviceAccount() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Firebase Admin credentials are not configured');
  }
  return { projectId, clientEmail, privateKey };
}

let app: App;

export function getAdminApp() {
  if (!getApps().length) {
    app = initializeApp({ credential: cert(serviceAccount()) });
  }
  return app || getApps()[0];
}

export function adminAuth() {
  return getAuth(getAdminApp());
}

export function adminDb() {
  return getFirestore(getAdminApp());
}

export async function verifyBearer(request: Request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  try {
    return await adminAuth().verifyIdToken(token, true);
  } catch {
    return null;
  }
}
