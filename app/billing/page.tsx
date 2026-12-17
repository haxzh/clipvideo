import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import BillingClient from '@/components/billing/BillingClient';
import { getSessionUser } from '@/lib/auth-server';
import { getCachedPlans } from '@/lib/data-cache';
import { adminDb } from '@/lib/firebase-admin';
import type { PaymentRecord, SubscriptionRecord } from '@/lib/types';

export default async function BillingPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/billing');

  const plans = await getCachedPlans();
  let subscription: SubscriptionRecord | null = null;
  let payments: PaymentRecord[] = [];
  let gstin = '';

  try {
    const db = adminDb();
    const [subDoc, userDoc, paySnap] = await Promise.all([
      db.collection('subscriptions').doc(user.uid).get(),
      db.collection('users').doc(user.uid).get(),
      db.collection('payments').where('uid', '==', user.uid).limit(20).get(),
    ]);
    if (subDoc.exists) subscription = subDoc.data() as SubscriptionRecord;
    if (userDoc.exists) gstin = (userDoc.data()?.gstin as string) || '';
    payments = paySnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  } catch {
    // Firestore unavailable in local dev
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar user={user} />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Billing</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">
            Subscription & Invoices
          </h1>
        </div>
        <BillingClient
          userEmail={user.email}
          userName={user.displayName || user.email}
          gstin={gstin}
          plans={plans}
          subscription={subscription}
          payments={payments}
        />
      </main>
      <Footer />
    </div>
  );
}
