'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Smartphone,
  Youtube,
  MessageCircle,
  Send,
  Mic,
  GraduationCap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const USE_CASES = [
  {
    id: 'reels',
    label: 'Instagram Reels',
    icon: Smartphone,
    clipLen: '30s – 90s',
    headline: 'Turn 1-hour podcasts into a week of Reels',
    description:
      'Drop your horizontal or vertical recording, pick 60s or 90s segments, and save every clip straight to your Reels folder in seconds—no quality loss.',
    href: '/video-splitter-for-instagram-reels',
  },
  {
    id: 'shorts',
    label: 'YouTube Shorts',
    icon: Youtube,
    clipLen: '60s',
    headline: 'Batch-cut long streams into 60s Shorts',
    description:
      'Gaming streams, tutorials, and vlogs split cleanly into 60-second chapters without waiting 20 minutes for a cloud upload.',
    href: '/split-video-for-youtube-shorts',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Status',
    icon: MessageCircle,
    clipLen: '30s',
    headline: 'Perfect 30-second WhatsApp Status parts',
    description:
      'WhatsApp caps status videos at 30 seconds. Cutline automatically slices your video into exact 30s parts in numbered order.',
    href: '/split-video-for-whatsapp-status',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    icon: Send,
    clipLen: '2m – 5m',
    headline: 'Break large files for fast Telegram sharing',
    description:
      'Split long coaching videos, church recordings, or event clips into 2-minute or 5-minute parts that send smoothly on mobile data.',
    href: '/use-cases',
  },
  {
    id: 'podcasts',
    label: 'Podcasts',
    icon: Mic,
    clipLen: '1m – 3m',
    headline: 'Zero-upload clipping for 2 GB+ episodes',
    description:
      'Pro creators use WORKERFS streaming to split multi-gigabyte 4K podcast masters locally on their laptop with flat RAM usage.',
    href: '/use-cases',
  },
  {
    id: 'lectures',
    label: 'Lectures & Courses',
    icon: GraduationCap,
    clipLen: '5m',
    headline: 'Keep student & course videos 100% private',
    description:
      'Teachers and ed-tech teams split 90-minute classes into 5-minute micro-lessons without ever uploading proprietary content.',
    href: '/use-cases',
  },
];

export default function UseCasesTabs() {
  const [activeId, setActiveId] = useState(USE_CASES[0].id);
  const current = USE_CASES.find((u) => u.id === activeId) || USE_CASES[0];
  const Icon = current.icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {USE_CASES.map((u) => {
          const active = u.id === activeId;
          const TabIcon = u.icon;
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => setActiveId(u.id)}
              className={`inline-flex items-center gap-2 rounded-control border px-4 py-2 text-sm font-semibold transition-all duration-150 ${
                active
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-border bg-surface/60 text-secondary-foreground hover:border-primary/35 hover:text-foreground'
              }`}
            >
              <TabIcon className="h-4 w-4" strokeWidth={1.5} />
              {u.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="glass-panel grid grid-cols-1 items-center gap-8 rounded-panel p-8 md:grid-cols-12"
        >
          <div className="space-y-4 md:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/12 px-3.5 py-1 text-xs font-semibold text-primary">
              <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
              Recommended length: {current.clipLen}
            </div>
            <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {current.headline}
            </h3>
            <p className="max-w-[65ch] text-base leading-relaxed text-secondary-foreground">
              {current.description}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href={current.href}>
                Explore {current.label} workflow <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </Button>
          </div>
          <div className="rounded-card border border-border bg-surface/80 p-6 md:col-span-4">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Output preview
            </p>
            <div className="mt-3.5 space-y-2 font-mono text-xs">
              <div className="rounded-lg border border-primary/25 bg-card px-3 py-2 text-primary">
                01 · video_part_001.mp4 ({current.clipLen})
              </div>
              <div className="rounded-lg bg-card px-3 py-2 text-foreground">
                02 · video_part_002.mp4 ({current.clipLen})
              </div>
              <div className="rounded-lg bg-card px-3 py-2 text-muted-foreground">
                03 · video_part_003.mp4 (remainder)
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
