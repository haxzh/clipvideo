import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy',
  description: 'Cutline 7-day refund policy and subscription cancellation terms.',
};

export default function RefundPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Refund & Cancellation Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: December 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">1. 7-Day Refund Guarantee</h2>
            <p className="mt-2">
              If Cutline Pro or Studio does not meet your expectations, you may request a full refund within 7 days of your initial subscription payment. Approved refunds are processed via Razorpay to your original payment method within 5–7 business days.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">2. Anytime Cancellation</h2>
            <p className="mt-2">
              You can cancel your recurring subscription anytime from the Billing page. Your paid limits remain active until the end of the current billing cycle, after which your account reverts to Free.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
