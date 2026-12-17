import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import DashboardClient from '@/components/dashboard/DashboardClient';
import { getSessionUser, getUserPlanId } from '@/lib/auth-server';
import { getCachedPlans } from '@/lib/data-cache';
import { adminDb } from '@/lib/firebase-admin';

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/dashboard');

  const [plans, planId] = await Promise.all([getCachedPlans(), getUserPlanId(user.uid)]);
  const plan = plans.find((p) => p.id === planId) ?? plans[0];

  let usedClipsToday = 0;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const doc = await adminDb().collection('usageCounters').doc(`${user.uid}_${today}`).get();
    if (doc.exists) usedClipsToday = Number(doc.data()?.clips || 0);
  } catch {
    // ignore
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar user={user} />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <DashboardClient
          userName={user.displayName || user.email.split('@')[0]}
          plan={plan}
          usedClipsToday={usedClipsToday}
        />
      </main>
      <Footer />
    </div>
  );
}
