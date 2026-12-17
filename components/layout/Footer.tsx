import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { CutlineLogo } from '@/components/ui/Logo';

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <CutlineLogo />
            <p className="max-w-xs text-sm leading-relaxed text-secondary-foreground">
              The fastest, most private way to turn long videos into clean short clips—right inside your browser.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
              Your video never leaves your device
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-foreground">Product</p>
            <ul className="mt-4 space-y-2.5 text-sm text-secondary-foreground">
              <li><Link href="/features" className="transition-colors hover:text-foreground">Features</Link></li>
              <li><Link href="/how-it-works" className="transition-colors hover:text-foreground">How it works</Link></li>
              <li><Link href="/use-cases" className="transition-colors hover:text-foreground">Use cases</Link></li>
              <li><Link href="/pricing" className="transition-colors hover:text-foreground">Pricing</Link></li>
              <li><Link href="/faq" className="transition-colors hover:text-foreground">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-foreground">Workflows</p>
            <ul className="mt-4 space-y-2.5 text-sm text-secondary-foreground">
              <li><Link href="/split-video-for-whatsapp-status" className="transition-colors hover:text-foreground">WhatsApp Status</Link></li>
              <li><Link href="/video-splitter-for-instagram-reels" className="transition-colors hover:text-foreground">Instagram Reels</Link></li>
              <li><Link href="/split-video-into-30-second-clips" className="transition-colors hover:text-foreground">30s Video Clips</Link></li>
              <li><Link href="/split-video-for-youtube-shorts" className="transition-colors hover:text-foreground">YouTube Shorts</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-foreground">Company & Legal</p>
            <ul className="mt-4 space-y-2.5 text-sm text-secondary-foreground">
              <li><Link href="/about" className="transition-colors hover:text-foreground">About</Link></li>
              <li><Link href="/contact" className="transition-colors hover:text-foreground">Contact</Link></li>
              <li><Link href="/privacy" className="transition-colors hover:text-foreground">Privacy Policy</Link></li>
              <li><Link href="/terms" className="transition-colors hover:text-foreground">Terms of Service</Link></li>
              <li><Link href="/refund" className="transition-colors hover:text-foreground">Refund Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-8 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} Cutline. Built for creators worldwide.</p>
          <p>100% client-side WebAssembly · Secure payments via Razorpay</p>
        </div>
      </div>
    </footer>
  );
}
