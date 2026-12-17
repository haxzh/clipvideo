import type { Metadata } from 'next';
import Link from 'next/link';
import { Zap, Target, Cpu, FolderOpen, Layers, WifiOff, ShieldCheck, ArrowRight } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Features — Fast Copy, Multi-Worker Engine & Offline PWA',
  description:
    'Explore Cutline features: Fast copy stream splitting, Accurate H.264 mode, WORKERFS 2 GB+ streaming, parallel Web Workers, and direct folder saving.',
};

const FEATURES = [
  {
    icon: Zap,
    title: 'Fast copy (-c copy)',
    desc: 'Copies original video and audio streams without re-encoding. Splitting a 1-hour video takes seconds, with zero quality loss.',
  },
  {
    icon: Target,
    title: 'Accurate cut (H.264)',
    desc: 'Need frame-exact cuts regardless of keyframes? Switch to Accurate cut for clean, re-encoded H.264 + AAC segments.',
  },
  {
    icon: Cpu,
    title: 'Adaptive Web Worker pool',
    desc: 'Automatically scales parallel workers based on your device CPU cores and memory while keeping the UI silky-smooth at 60fps.',
  },
  {
    icon: FolderOpen,
    title: 'WORKERFS + Direct folder saving',
    desc: 'Reads 2 GB+ files directly from disk without loading them into RAM, and writes each finished clip straight into your chosen folder.',
  },
  {
    icon: Layers,
    title: 'Streaming ZIP fallback',
    desc: 'Using Safari, Firefox, or mobile? Cutline streams all clips into a single ZIP download or individual clip buttons.',
  },
  {
    icon: WifiOff,
    title: 'Offline-ready PWA',
    desc: 'After your first visit, our Service Worker caches the FFmpeg WebAssembly engine so you can split videos completely offline.',
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Features</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Desktop-grade video splitting inside your browser.
          </h1>
          <p className="mt-4 text-base text-muted-foreground">
            Built with WebAssembly, WORKERFS, and File System Access API so your video never leaves your device.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-2xl border border-border bg-card p-7">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-5 font-display text-xl font-bold">{f.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-3xl border border-primary/30 bg-primary/10 p-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-primary" />
            <div>
              <h3 className="font-display text-xl font-bold">Ready to test it on your own video?</h3>
              <p className="text-sm text-muted-foreground">Zero signup required to try Free splitting.</p>
            </div>
          </div>
          <Button asChild size="lg">
            <Link href="/#splitter">
              Open splitter <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
