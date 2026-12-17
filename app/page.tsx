import Link from 'next/link';
import {
  Zap,
  Target,
  FolderOpen,
  Cpu,
  Layers,
  ArrowRight,
  Upload,
  Sliders,
  Download,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import LazySplitter from '@/components/splitter/LazySplitter';
import PricingSection from '@/components/pricing/PricingSection';
import UseCasesTabs from '@/components/home/UseCasesTabs';
import {
  FadeUp,
  PrivacyShieldSvg,
  SpeedComparisonBars,
} from '@/components/home/MotionPrimitives';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  getCachedFaqs,
  getCachedPlans,
  getCachedSiteSettings,
  getCachedTestimonials,
} from '@/lib/data-cache';

export const revalidate = 3600;

export default async function HomePage() {
  const [plans, faqs, testimonials, settings] = await Promise.all([
    getCachedPlans(),
    getCachedFaqs(),
    getCachedTestimonials(),
    getCachedSiteSettings(),
  ]);

  const freePlan = plans.find((p) => p.isDefaultFree || p.id === 'free') ?? plans[0];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Cutline',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web, Chrome, Edge, Safari, Firefox',
    description:
      'Private browser-based video splitter. Split long videos into short clips locally with zero server uploads.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar announcement={settings.announcementEnabled ? settings.announcementBanner : null} />

      <main>
        {/* 1. Hero + Live Splitter Card */}
        <section id="splitter" className="relative overflow-hidden border-b border-border bg-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-32 -top-32 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(219,234,254,0.85)_0%,rgba(239,246,255,0.4)_45%,rgba(255,255,255,0)_75%)]"
          />
          <div className="relative mx-auto max-w-[1200px] px-4 pb-20 pt-14 sm:px-6 md:pb-[120px] md:pt-[100px]">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-border-blue bg-tint px-3.5 py-1.5 text-xs font-semibold text-primary">
                Multi-worker engine, zero uploads
              </div>

              <h1 className="mt-6 text-[38px] font-extrabold leading-[1.05] tracking-[-0.04em] text-foreground sm:text-[56px] lg:text-[72px] lg:leading-[1.02]">
                Long video. Clean <span className="text-primary">cuts.</span>
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-secondary-foreground sm:text-lg">
                Split long recordings into Reels, Shorts, and WhatsApp Status clips locally on your device.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button asChild size="lg">
                  <Link href="/signup">
                    Get started <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link href="#how-it-works">How it works</Link>
                </Button>
              </div>
            </div>

            <div className="mt-12 md:mt-14">
              <LazySplitter planLimits={freePlan?.limits} planName={freePlan?.name || 'Free'} />
            </div>
          </div>
        </section>

        {/* 2. Trust Strip */}
        <section className="border-b border-border bg-surface/60">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs font-semibold uppercase tracking-wider text-secondary-foreground sm:px-6">
            <span className="text-foreground">{settings.statsCreators} creators</span>
            <span>{settings.statsClipsExported} clips exported</span>
            <span className="text-primary">{settings.statsAvgSpeed} than upload tools</span>
            <span>Direct folder saving</span>
            <span>Zero server bandwidth</span>
          </div>
        </section>

        {/* 3. How It Works (3 numbered cards with icons) */}
        <section id="how-it-works" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-[120px]">
          <FadeUp className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">How it works</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Three steps. Zero waiting for uploads.
            </h2>
          </FadeUp>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: '01',
                icon: Upload,
                title: 'Drop your video',
                desc: 'Pick any MP4, MOV, MKV, or WebM. Metadata and preview load locally in milliseconds.',
              },
              {
                num: '02',
                icon: Sliders,
                title: 'Pick length & mode',
                desc: 'Choose 15s–5m chips or custom seconds. Fast copy splits without re-encoding.',
              },
              {
                num: '03',
                icon: Download,
                title: 'Save straight to disk',
                desc: 'Clips stream directly into your chosen folder or download as a clean ZIP.',
              },
            ].map((step, i) => {
              const Icon = step.icon;
              return (
                <FadeUp key={step.num} delay={i * 0.08}>
                  <div className="glass-panel h-full rounded-card p-8 transition-colors hover:border-primary/35">
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/12 text-primary">
                        <Icon className="h-5 w-5" strokeWidth={1.5} />
                      </div>
                      <span className="font-mono text-sm font-bold text-muted-foreground">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="mt-6 font-display text-xl font-bold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-secondary-foreground">
                      {step.desc}
                    </p>
                  </div>
                </FadeUp>
              );
            })}
          </div>
        </section>

        {/* 4. Features Bento Grid (mixed card sizes) */}
        <section className="border-y border-border bg-surface/40">
          <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-[120px]">
            <FadeUp className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">
                Engineered for speed
              </p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Desktop-grade power. Zero cloud queues.
              </h2>
            </FadeUp>

            <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-6">
              <FadeUp className="md:col-span-4">
                <div className="glass-panel flex h-full flex-col justify-between rounded-card p-8">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <Zap className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="mt-6">
                    <h3 className="font-display text-2xl font-bold text-foreground">
                      Instant Fast copy (-c copy)
                    </h3>
                    <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-secondary-foreground">
                      Copies original video and audio streams without re-encoding. A 1-hour podcast splits into 40 clean Reels in seconds with zero quality loss.
                    </p>
                  </div>
                </div>
              </FadeUp>

              <FadeUp delay={0.05} className="md:col-span-2">
                <div className="glass-panel flex h-full flex-col justify-between rounded-card p-8">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/15 text-gold">
                    <Target className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <div className="mt-6">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-xl font-bold text-foreground">Accurate cut</h3>
                      <Badge variant="gold">Pro</Badge>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                      Frame-exact H.264 re-encode when you need pinpoint timestamps.
                    </p>
                  </div>
                </div>
              </FadeUp>

              <FadeUp delay={0.08} className="md:col-span-2">
                <div className="glass-panel h-full rounded-card p-7">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <Cpu className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-foreground">
                    Multi-worker pool
                  </h3>
                  <p className="mt-2 text-sm text-secondary-foreground">
                    Processes clips in parallel scaled to your CPU cores and RAM.
                  </p>
                </div>
              </FadeUp>

              <FadeUp delay={0.12} className="md:col-span-2">
                <div className="glass-panel h-full rounded-card p-7">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <FolderOpen className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-foreground">
                    WORKERFS + Folder save
                  </h3>
                  <p className="mt-2 text-sm text-secondary-foreground">
                    2 GB+ files keep RAM flat by writing each clip straight to disk.
                  </p>
                </div>
              </FadeUp>

              <FadeUp delay={0.16} className="md:col-span-2">
                <div className="glass-panel h-full rounded-card p-7">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <Layers className="h-5 w-5" strokeWidth={1.5} />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-foreground">
                    Streaming ZIP & PWA
                  </h3>
                  <p className="mt-2 text-sm text-secondary-foreground">
                    Safari/Firefox/mobile ZIP fallback plus offline PWA installation.
                  </p>
                </div>
              </FadeUp>
            </div>
          </div>
        </section>

        {/* 5. Speed Comparison (animated bars) */}
        <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-[120px]">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <FadeUp className="space-y-4 lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Speed first</p>
              <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Why wait 20 minutes to upload a 1.5 GB video?
              </h2>
              <p className="max-w-[65ch] text-base leading-relaxed text-secondary-foreground">
                Cloud clippers force you to upload your entire raw video, wait in a queue, and download every clip back. Cutline skips the internet completely.
              </p>
            </FadeUp>
            <div className="lg:col-span-7">
              <SpeedComparisonBars />
            </div>
          </div>
        </section>

        {/* 6. Use Cases (tabbed cards) */}
        <section className="border-y border-border bg-surface/40">
          <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-[120px]">
            <FadeUp className="mb-10 max-w-xl">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Use cases</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Built for Indian creators & global teams.
              </h2>
            </FadeUp>
            <UseCasesTabs />
          </div>
        </section>

        {/* 7. Privacy Section (shield illustration) */}
        <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-[120px]">
          <div className="glass-panel grid grid-cols-1 items-center gap-10 rounded-panel p-8 sm:p-12 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <Badge variant="default">Privacy guarantee</Badge>
              <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Your unreleased footage never touches a server.
              </h2>
              <p className="max-w-[65ch] text-base leading-relaxed text-secondary-foreground">
                Whether you’re cutting confidential course modules, client podcasts, or personal family clips, Cutline runs inside an isolated WebAssembly sandbox on your own machine. Turn off your Wi-Fi and it still works.
              </p>
            </div>
            <div className="lg:col-span-5">
              <PrivacyShieldSvg />
            </div>
          </div>
        </section>

        {/* 8. Pricing Section */}
        <section id="pricing" className="relative overflow-hidden border-y border-border bg-surface">
          <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-[120px]">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">Pricing</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
                Simple, transparent plans in INR.
              </h2>
              <p className="mt-4 text-base text-secondary-foreground">
                Start free with zero signup. Upgrade to Pro for 2 GB+ files, Accurate cut, and unlimited daily clips.
              </p>
            </div>
            <PricingSection plans={plans} />
          </div>
        </section>

        {/* 9. Testimonials Marquee */}
        <section className="overflow-hidden py-16 md:py-[120px]">
          <div className="mx-auto mb-10 max-w-[1200px] px-4 sm:px-6">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Creators</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Trusted by editors who value speed & privacy.
            </h2>
          </div>

          <div className="relative flex overflow-hidden">
            <div className="animate-marquee flex gap-6 px-4">
              {[...testimonials, ...testimonials].map((t, idx) => (
                <div
                  key={`${t.id}-${idx}`}
                  className="glass-panel flex w-[340px] shrink-0 flex-col justify-between rounded-card p-6 sm:w-[380px]"
                >
                  <div>
                    {t.metric && (
                      <Badge variant="gold" className="mb-4">
                        {t.metric}
                      </Badge>
                    )}
                    <p className="text-sm leading-relaxed text-foreground">“{t.quote}”</p>
                  </div>
                  <div className="mt-6 border-t border-border pt-4">
                    <p className="text-sm font-bold text-foreground">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 10. FAQ Accordion */}
        <section className="border-t border-border bg-surface/40">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 md:py-[120px]">
            <div className="mb-10 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">FAQ</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Questions, answered.
              </h2>
            </div>
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq) => (
                <AccordionItem key={faq.id} value={faq.id}>
                  <AccordionTrigger>{faq.question}</AccordionTrigger>
                  <AccordionContent>{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* 11. Final Big CTA Band */}
        <section className="relative overflow-hidden border-t border-border bg-white">
          <div className="mx-auto flex max-w-[1200px] flex-col items-center px-4 py-20 text-center sm:px-6 md:py-[120px]">
            <h2 className="max-w-3xl font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
              Ready to cut without the upload wait?
            </h2>
            <p className="mt-4 max-w-lg text-base text-secondary-foreground">
              Drop a video right now—no signup required—or create an account to unlock Pro speed.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/#splitter">
                  Start splitting free <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/pricing">View Pro plans</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* 12. 4-Column Footer */}
      <Footer />
    </div>
  );
}
