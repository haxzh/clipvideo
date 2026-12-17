import type { Metadata } from 'next';
import { Check, Minus, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import PricingSection from '@/components/pricing/PricingSection';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { getCachedFaqs, getCachedPlans } from '@/lib/data-cache';
import { formatBytes } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Pricing — Free, Pro & Studio Plans',
  description:
    'Transparent pricing in INR for Cutline. Start free with zero uploads, or upgrade to Pro for 2 GB+ files, Accurate cut, and unlimited clips.',
};

export const revalidate = 3600;

export default async function PricingPage() {
  const [plans, faqs] = await Promise.all([getCachedPlans(), getCachedFaqs()]);
  const billingFaqs = faqs.filter((f) => f.category === 'billing' || f.category === 'general');

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Pricing</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Pay for speed & power, never for server bandwidth.
          </h1>
          <p className="mt-4 text-base text-muted-foreground">
            Because your video never leaves your device, our plans stay simple and affordable.
          </p>
        </div>

        <PricingSection plans={plans} />

        {/* Feature Comparison Table */}
        <section className="mt-20">
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Compare plans
          </h2>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-border bg-secondary/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-6 py-4">Capability</th>
                  {plans.map((p) => (
                    <th key={p.id} className="px-6 py-4 font-bold text-foreground">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="px-6 py-4 font-medium">Max video file size</td>
                  {plans.map((p) => (
                    <td key={p.id} className="px-6 py-4">
                      {formatBytes(p.limits.maxFileSizeBytes, 0)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-4 font-medium">Daily clip limit</td>
                  {plans.map((p) => (
                    <td key={p.id} className="px-6 py-4">
                      {p.limits.dailyClipLimit > 10000 ? 'Unlimited' : `${p.limits.dailyClipLimit} / day`}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-4 font-medium">Fast copy (-c copy)</td>
                  {plans.map((p) => (
                    <td key={p.id} className="px-6 py-4">
                      <Check className="h-4 w-4 text-primary" />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-4 font-medium">Accurate cut (H.264 re-encode)</td>
                  {plans.map((p) => (
                    <td key={p.id} className="px-6 py-4">
                      {p.limits.modes.includes('accurate') ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : (
                        <Minus className="h-4 w-4 text-muted-foreground" />
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-4 font-medium">Custom clip length & batch queue</td>
                  {plans.map((p) => (
                    <td key={p.id} className="px-6 py-4">
                      {p.limits.customClipLength ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : (
                        <Minus className="h-4 w-4 text-muted-foreground" />
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-6 py-4 font-medium">Team seats</td>
                  {plans.map((p) => (
                    <td key={p.id} className="px-6 py-4">
                      {p.limits.teamSeats}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Billing FAQ */}
        <section className="mx-auto mt-20 max-w-3xl">
          <div className="mb-6 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl font-bold">Billing & refund questions</h2>
          </div>
          <Accordion type="single" collapsible>
            {billingFaqs.map((f) => (
              <AccordionItem key={f.id} value={f.id}>
                <AccordionTrigger>{f.question}</AccordionTrigger>
                <AccordionContent>{f.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>
      <Footer />
    </div>
  );
}
