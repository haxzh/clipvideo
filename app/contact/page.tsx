import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { getCachedSiteSettings } from '@/lib/data-cache';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with the Cutline team for support, billing, GST invoices, or Studio inquiries.',
};

export default async function ContactPage() {
  const settings = await getCachedSiteSettings();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Contact Cutline</h1>
        <p className="mt-3 text-base text-muted-foreground">
          Need help with Razorpay billing, GST invoices, or a video codec? Reach out anytime.
        </p>
        <div className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-7 text-sm">
          <p>
            <strong>Support Email:</strong>{' '}
            <a href={`mailto:${settings.supportEmail}`} className="text-primary underline">
              {settings.supportEmail}
            </a>
          </p>
          <p>
            <strong>Response Time:</strong> Within 24 business hours (Monday–Saturday, IST).
          </p>
          <p>
            <strong>Refund Requests:</strong> Include your account email and Razorpay Payment ID for fastest processing.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
