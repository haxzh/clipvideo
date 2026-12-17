import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Cutline Privacy Policy: your videos are processed 100% locally in your browser and never uploaded to any server.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: December 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">1. Zero-Upload Video Processing</h2>
            <p className="mt-2">
              Cutline is built on a strict local-first architecture. All video decoding, splitting, and exporting occur exclusively inside your browser using WebAssembly and Web Workers. Your video files and exported clips never leave your device and are never uploaded to Cutline servers.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">2. Account & Billing Information</h2>
            <p className="mt-2">
              If you create an account, we store your email address, display name, optional GSTIN, and subscription status in Google Firebase (Authentication & Cloud Firestore). Payment processing is handled by Razorpay; we never store raw card or UPI credentials.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-bold text-foreground">3. Local Metadata & Data Deletion</h2>
            <p className="mt-2">
              Your split history (filenames, clip counts, durations) and presets are stored locally in your browser. You may export your account data or permanently delete your account anytime from Settings.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
