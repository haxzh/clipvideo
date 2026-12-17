import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import UseCasesTabs from '@/components/home/UseCasesTabs';

export const metadata: Metadata = {
  title: 'Use Cases — Reels, Shorts, WhatsApp Status, Podcasts & Lectures',
  description:
    'See how Indian creators, podcasters, teachers, and agencies use Cutline to split long videos into short clips in seconds.',
};

export default function UseCasesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Use cases</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Every short-form workflow, 10x faster.
          </h1>
          <p className="mt-4 text-base text-muted-foreground">
            Pick your platform below to see recommended clip durations and local export workflows.
          </p>
        </div>
        <UseCasesTabs />
      </main>
      <Footer />
    </div>
  );
}
