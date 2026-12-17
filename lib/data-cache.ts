import { unstable_cache } from 'next/cache';
import { adminDb } from './firebase-admin';
import {
  DEFAULT_FAQS,
  DEFAULT_PLANS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TESTIMONIALS,
} from './constants';
import type { FAQItem, PlanRecord, SiteSettings, TestimonialItem } from './types';

function hasFirebaseAdminConfig(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

export const getCachedPlans = unstable_cache(
  async (): Promise<PlanRecord[]> => {
    if (!hasFirebaseAdminConfig()) return DEFAULT_PLANS;
    try {
      const snap = await adminDb()
        .collection('plans')
        .where('visible', '==', true)
        .orderBy('order', 'asc')
        .get();
      if (snap.empty) return DEFAULT_PLANS;
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlanRecord, 'id'>) }));
    } catch {
      return DEFAULT_PLANS;
    }
  },
  ['public-plans'],
  { tags: ['plans'], revalidate: 3600 }
);

export const getCachedAllPlansAdmin = async (): Promise<PlanRecord[]> => {
  if (!hasFirebaseAdminConfig()) return DEFAULT_PLANS;
  try {
    const snap = await adminDb().collection('plans').orderBy('order', 'asc').get();
    if (snap.empty) return DEFAULT_PLANS;
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlanRecord, 'id'>) }));
  } catch {
    return DEFAULT_PLANS;
  }
};

export const getCachedFaqs = unstable_cache(
  async (): Promise<FAQItem[]> => {
    if (!hasFirebaseAdminConfig()) return DEFAULT_FAQS;
    try {
      const snap = await adminDb().collection('faqs').orderBy('order', 'asc').get();
      if (snap.empty) return DEFAULT_FAQS;
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FAQItem, 'id'>) }));
    } catch {
      return DEFAULT_FAQS;
    }
  },
  ['public-faqs'],
  { tags: ['content', 'faqs'], revalidate: 3600 }
);

export const getCachedTestimonials = unstable_cache(
  async (): Promise<TestimonialItem[]> => {
    if (!hasFirebaseAdminConfig()) return DEFAULT_TESTIMONIALS;
    try {
      const snap = await adminDb().collection('testimonials').orderBy('order', 'asc').get();
      if (snap.empty) return DEFAULT_TESTIMONIALS;
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TestimonialItem, 'id'>) }));
    } catch {
      return DEFAULT_TESTIMONIALS;
    }
  },
  ['public-testimonials'],
  { tags: ['content', 'testimonials'], revalidate: 3600 }
);

export const getCachedSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    if (!hasFirebaseAdminConfig()) return DEFAULT_SITE_SETTINGS;
    try {
      const doc = await adminDb().collection('siteSettings').doc('global').get();
      if (!doc.exists) return DEFAULT_SITE_SETTINGS;
      return { ...DEFAULT_SITE_SETTINGS, ...(doc.data() as Partial<SiteSettings>) };
    } catch {
      return DEFAULT_SITE_SETTINGS;
    }
  },
  ['site-settings'],
  { tags: ['content', 'siteSettings'], revalidate: 3600 }
);
