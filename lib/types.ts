export type CutMode = 'fast' | 'accurate';

export type PlanId = 'free' | 'pro' | 'studio' | string;

export interface PlanRecord {
  id: PlanId;
  name: string;
  tagline: string;
  currency: string;
  monthlyPrice: number; // in major currency units e.g. 299 INR
  yearlyPrice: number;  // in major currency units e.g. 2399 INR
  lifetimePrice?: number | null;
  razorpayMonthlyPlanId?: string | null;
  razorpayYearlyPlanId?: string | null;
  badge?: string | null; // e.g. "Most popular"
  features: string[];
  limits: {
    maxFileSizeBytes: number;
    dailyClipLimit: number;
    dailySplitLimit: number;
    modes: CutMode[];
    batchQueue: boolean;
    customClipLength: boolean;
    presetsLimit: number;
    teamSeats: number;
  };
  order: number;
  visible: boolean;
  isDefaultFree?: boolean;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'user' | 'admin';
  planId: PlanId;
  banned?: boolean;
  gstin?: string;
  createdAt: string;
  updatedAt: string;
}

export type SubscriptionStatus =
  | 'active'
  | 'authenticated'
  | 'pending'
  | 'halted'
  | 'cancelled'
  | 'completed'
  | 'expired'
  | 'grace_period';

export interface SubscriptionRecord {
  uid: string;
  planId: PlanId;
  billingCycle: 'monthly' | 'yearly' | 'lifetime' | 'manual';
  status: SubscriptionStatus;
  razorpaySubscriptionId?: string;
  razorpayCustomerId?: string;
  razorpayPlanId?: string;
  amount: number;
  currency: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  graceUntil?: string | null;
  cancelAtPeriodEnd?: boolean;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  uid: string;
  email?: string;
  planId: PlanId;
  razorpayPaymentId: string;
  razorpaySubscriptionId?: string;
  razorpayOrderId?: string;
  amount: number; // major units
  currency: string;
  method?: string;
  status: 'captured' | 'failed' | 'refunded';
  couponCode?: string | null;
  invoiceNumber?: string;
  createdAt: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  maxUses: number;
  usedCount: number;
  expiresAt?: string | null;
  active: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
  createdAt: string;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: 'general' | 'privacy' | 'billing' | 'technical';
  order: number;
}

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  quote: string;
  metric?: string;
  order: number;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  announcementBanner: string;
  announcementEnabled: boolean;
  maintenanceMode: boolean;
  supportEmail: string;
  statsCreators: string;
  statsClipsExported: string;
  statsAvgSpeed: string;
}

export interface SplitHistoryEntry {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  durationSeconds: number;
  clipLengthSeconds: number;
  clipCount: number;
  mode: CutMode;
  outputMethod: 'folder' | 'zip' | 'individual';
  elapsedMs: number;
  createdAt: string;
}

export interface SplitPreset {
  id: string;
  name: string;
  clipLengthSeconds: number;
  mode: CutMode;
  namingPattern: string; // e.g. "{name}_clip_{index}"
  createdAt: string;
}
