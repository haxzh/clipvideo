import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'How It Works — Local Browser Video Splitting',
  description: 'Learn how Cutline splits 2 GB+ videos locally in your browser without uploading a single byte.',
};

export default function HowItWorksPage() {
  const steps = [
    {
      n: '01',
      title: 'Select or drop your video',
      body: 'Cutline reads only the file header locally using your browser’s media decoder to extract duration, resolution, and a preview frame.',
    },
    {
      n: '02',
      title: 'Mount with WORKERFS (Zero RAM spike)',
      body: 'Instead of copying a 2 GB file into memory, our Web Worker pool mounts your file handle directly and reads only the byte ranges needed for each clip.',
    },
    {
      n: '03',
      title: 'Parallel WebAssembly splitting',
      body: 'Each worker runs FFmpeg WebAssembly in Fast copy (-c copy) or Accurate cut mode, reporting per-clip progress, speed, and ETA in real time.',
    },
    {
      n: '04',
      title: 'Stream straight to folder or ZIP',
      body: 'The moment a clip finishes, it is written to your chosen folder via File System Access API—or bundled into a streaming ZIP on Safari/Firefox/mobile.',
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Architecture</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
          How Cutline works without servers.
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          Traditional tools upload your video, process it on a remote server, and make you download it again. Cutline runs the entire pipeline on your own CPU.
        </p>

        <div className="mt-12 space-y-6">
          {steps.map((s) => (
            <div key={s.n} className="flex gap-6 rounded-2xl border border-border bg-card p-7">
              <span className="font-mono text-lg font-bold text-primary">{s.n}</span>
              <div>
                <h2 className="font-display text-xl font-bold">{s.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12">
          <Button asChild size="lg">
            <Link href="/#splitter">
              Try it now <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
