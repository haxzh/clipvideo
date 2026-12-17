import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import SettingsClient from '@/components/dashboard/SettingsClient';
import { getSessionUser } from '@/lib/auth-server';
import { adminDb } from '@/lib/firebase-admin';

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/settings');

  let gstin = '';
  let displayName = user.displayName || '';
  try {
    const doc = await adminDb().collection('users').doc(user.uid).get();
    if (doc.exists) {
      gstin = (doc.data()?.gstin as string) || '';
      displayName = (doc.data()?.displayName as string) || displayName;
    }
  } catch {
    // ignore
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar user={user} />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Account</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">Settings</h1>
        </div>
        <SettingsClient
          email={user.email}
          initialName={displayName}
          initialGstin={gstin}
        />
      </main>
      <Footer />
    </div>
  );
}
