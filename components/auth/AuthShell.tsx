import Link from 'next/link';
import { Scissors, ShieldCheck, Zap, FolderOpen } from 'lucide-react';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export default function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-background text-foreground lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-card/60 p-12 lg:col-span-5 lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-primary/15 blur-3xl"
        />
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Scissors className="h-5 w-5" />
            </span>
            <span>cutline</span>
          </Link>
        </div>

        <div className="space-y-8">
          <h2 className="font-display text-3xl font-extrabold tracking-tight">
            Long video. <span className="text-primary">Clean cuts.</span>
          </h2>
          <div className="space-y-5 text-sm text-muted-foreground">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">Your video never leaves your device</p>
                <p>100% browser-based splitting via WebAssembly & WORKERFS.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Zap className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">Instant Fast copy mode</p>
                <p>Cut 1-hour podcasts into Reels or Shorts in seconds.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FolderOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">Direct folder saving</p>
                <p>Clips stream straight to disk so memory stays flat even on 2 GB+ files.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} Cutline · Private local video splitting
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-7">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2 font-display text-xl font-extrabold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Scissors className="h-4 w-4" />
              </span>
              <span>cutline</span>
            </Link>
          </div>
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
