import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Cutline Terms of Service governing use of our local browser-based video splitter and paid plans.',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Terms of Service</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: December 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">1. Service Scope</h2>
            <p className="mt-2">
              Cutline provides browser-based video splitting software. Because processing runs on your local hardware, performance depends on your device CPU, memory, and browser capabilities.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">2. Subscriptions & Fair Use</h2>
            <p className="mt-2">
              Paid plans (Pro and Studio) are billed monthly or yearly via Razorpay. Subscriptions renew automatically unless cancelled before the next billing date. Account sharing outside Studio team seats is not permitted.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">3. Content Responsibility</h2>
            <p className="mt-2">
              You retain 100% ownership and responsibility for all videos you process with Cutline. You agree not to use the service for unlawful content.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
