import Link from 'next/link';
import { CheckCircle2, ArrowRight, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import LazySplitter from '@/components/splitter/LazySplitter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getCachedPlans } from '@/lib/data-cache';

interface SeoLandingPageProps {
  badge: string;
  headline: string;
  subheadline: string;
  defaultClipSeconds: number;
  bullets: string[];
  faq: Array<{ q: string; a: string }>;
}

export default async function SeoLandingPage({
  badge,
  headline,
  subheadline,
  defaultClipSeconds,
  bullets,
  faq,
}: SeoLandingPageProps) {
  const plans = await getCachedPlans();
  const freePlan = plans.find((p) => p.isDefaultFree || p.id === 'free') ?? plans[0];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 max-w-3xl">
          <Badge variant="default" className="mb-4">
            <ShieldCheck className="h-3.5 w-3.5" />
            {badge}
          </Badge>
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            {headline}
          </h1>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">{subheadline}</p>
        </div>

        <LazySplitter
          planLimits={freePlan?.limits}
          planName={freePlan?.name || 'Free'}
          defaultClipSeconds={defaultClipSeconds}
        />

        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-7">
            <h2 className="font-display text-2xl font-bold">Why use Cutline for this workflow</h2>
            <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
              {bullets.map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="text-foreground">{b}</span>
                </li>
              ))}
            </ul>
            <Button asChild className="mt-6" variant="outline" size="sm">
              <Link href="/pricing">
                See Pro & Studio limits <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-7">
            <h2 className="font-display text-2xl font-bold">Quick answers</h2>
            <div className="mt-5 space-y-4">
              {faq.map((item) => (
                <div key={item.q}>
                  <p className="text-sm font-semibold text-foreground">{item.q}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
