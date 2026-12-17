import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import LazyAdminDashboard from '@/components/admin/LazyAdminDashboard';
import { getSessionUser } from '@/lib/auth-server';
import { getCachedAllPlansAdmin, getCachedSiteSettings } from '@/lib/data-cache';
import { adminDb } from '@/lib/firebase-admin';
import type { AuditLogRecord, CouponRecord, PaymentRecord, UserProfile } from '@/lib/types';

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'admin') redirect('/dashboard');

  const [plans, settings] = await Promise.all([
    getCachedAllPlansAdmin(),
    getCachedSiteSettings(),
  ]);

  let users: UserProfile[] = [];
  let payments: PaymentRecord[] = [];
  let coupons: CouponRecord[] = [];
  let logs: AuditLogRecord[] = [];

  try {
    const db = adminDb();
    const [uSnap, pSnap, cSnap, lSnap] = await Promise.all([
      db.collection('users').limit(150).get(),
      db.collection('payments').limit(150).get(),
      db.collection('coupons').limit(50).get(),
      db.collection('auditLogs').limit(50).get(),
    ]);
    users = uSnap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserProfile, 'uid'>) }));
    payments = pSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
    coupons = cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CouponRecord, 'id'>) }));
    logs = lSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  } catch {
    // ignore
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar user={user} />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Admin</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">
            Cutline Control Center
          </h1>
        </div>
        <LazyAdminDashboard
          initialPlans={plans}
          initialUsers={users}
          initialPayments={payments}
          initialCoupons={coupons}
          initialLogs={logs}
          initialSettings={settings}
        />
      </main>
    </div>
  );
}
