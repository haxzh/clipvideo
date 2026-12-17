import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'About Cutline',
  description: 'Why we built Cutline: fast, zero-upload local video splitting for creators and teams.',
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">About</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight">
          Built to make video splitting instant and private.
        </h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-muted-foreground">
          <p>
            Most online video splitters force creators to upload gigabytes of raw footage to remote servers just to cut a 30-second WhatsApp Status or 60-second Reel. That wastes mobile data, time, and privacy.
          </p>
          <p>
            Cutline flips the architecture: modern browsers can run FFmpeg via WebAssembly and stream files directly from disk via WORKERFS and File System Access API. Your video stays on your device, and your clips are ready in seconds.
          </p>
        </div>
        <div className="mt-8">
          <Button asChild>
            <Link href="/#splitter">Try Cutline now</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
