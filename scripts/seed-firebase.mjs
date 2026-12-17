import 'dotenv/config';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const {
  FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
} = process.env;

if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
  throw new Error('Firebase Admin environment variables are required.');
}

if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });
}

const auth = getAuth();
const db = getFirestore();
const now = new Date().toISOString();

if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  let user;
  try {
    user = await auth.getUserByEmail(ADMIN_EMAIL);
  } catch {
    user = await auth.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      displayName: 'Cutline Admin',
      emailVerified: true,
    });
  }
  await auth.setCustomUserClaims(user.uid, { role: 'admin' });
  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      email: ADMIN_EMAIL,
      displayName: 'Cutline Admin',
      role: 'admin',
      planId: 'studio',
      banned: false,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
  console.log(`Admin user & custom claim set for ${ADMIN_EMAIL}`);
}

const plans = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Private local splitting for quick daily clips.',
    currency: 'INR',
    monthlyPrice: 0,
    yearlyPrice: 0,
    badge: null,
    features: [
      'Up to 300 MB file size',
      'Up to 15 clips & 3 splits/day',
      'Fast copy mode (instant stream copy)',
      'Standard clip lengths (15s, 30s, 1m, 2m, 3m, 5m)',
      'Direct folder saving & ZIP fallback',
      '100% private — zero server uploads',
    ],
    limits: {
      maxFileSizeBytes: 300 * 1024 * 1024,
      dailyClipLimit: 15,
      dailySplitLimit: 3,
      modes: ['fast'],
      batchQueue: false,
      customClipLength: false,
      presetsLimit: 2,
      teamSeats: 1,
    },
    order: 1,
    visible: true,
    isDefaultFree: true,
    updatedAt: now,
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Built for Reels, Shorts, podcasters & solo editors.',
    currency: 'INR',
    monthlyPrice: 299,
    yearlyPrice: 2399,
    badge: 'Most popular',
    features: [
      'Large files (2 GB+ supported via WORKERFS)',
      'Unlimited clips & daily splits',
      'Fast copy + Accurate cut (frame-exact H.264)',
      'Custom clip lengths & naming presets',
      'Multi-worker parallel clip processing',
      'Batch queue for multiple videos',
      'Offline PWA support',
    ],
    limits: {
      maxFileSizeBytes: 10 * 1024 * 1024 * 1024,
      dailyClipLimit: 999999,
      dailySplitLimit: 999999,
      modes: ['fast', 'accurate'],
      batchQueue: true,
      customClipLength: true,
      presetsLimit: 50,
      teamSeats: 1,
    },
    order: 2,
    visible: true,
    updatedAt: now,
  },
  {
    id: 'studio',
    name: 'Studio',
    tagline: 'For agencies, coaching institutes & media teams.',
    currency: 'INR',
    monthlyPrice: 799,
    yearlyPrice: 6499,
    badge: 'Teams',
    features: [
      'Everything in Pro with no limits',
      'Up to 5 team seats',
      'Unlimited saved presets & batch workflows',
      'GST-compliant PDF invoices',
      'Priority email & onboarding support',
    ],
    limits: {
      maxFileSizeBytes: 25 * 1024 * 1024 * 1024,
      dailyClipLimit: 999999,
      dailySplitLimit: 999999,
      modes: ['fast', 'accurate'],
      batchQueue: true,
      customClipLength: true,
      presetsLimit: 500,
      teamSeats: 5,
    },
    order: 3,
    visible: true,
    updatedAt: now,
  },
];

for (const plan of plans) {
  await db.collection('plans').doc(plan.id).set(plan, { merge: true });
}

await db.collection('siteSettings').doc('global').set(
  {
    siteName: 'Cutline',
    tagline: 'Long video. Clean cuts.',
    announcementBanner:
      'New: Multi-worker local engine — split a 1 GB podcast into 30s Reels in seconds with zero uploads.',
    announcementEnabled: true,
    maintenanceMode: false,
    supportEmail: 'support@cutline.app',
    statsCreators: '18,400+',
    statsClipsExported: '1.2M+',
    statsAvgSpeed: '14x faster',
  },
  { merge: true }
);

console.log('Cutline Firestore seed complete.');
