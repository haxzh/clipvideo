'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Zap, UploadCloud, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function FadeUp({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.28, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function SpeedComparisonBars() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="space-y-5">
      <div className="rounded-card border border-border-blue bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2.5 text-base font-bold text-foreground">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-tint text-primary">
              <Zap className="h-4 w-4" strokeWidth={1.75} />
            </span>
            Cutline (Local Fast Copy)
          </span>
          <Badge variant="default">~18 seconds</Badge>
        </div>
        <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-primary-light">
          <motion.div
            initial={prefersReducedMotion ? { width: '14%' } : { width: 0 }}
            whileInView={{ width: '14%' }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className="h-full rounded-full bg-primary"
          />
        </div>
        <p className="mt-3 text-xs text-secondary-foreground">
          0 MB uploaded · Parallel Web Workers · Streams straight to your folder
        </p>
      </div>

      <div className="rounded-card border border-border bg-white p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2.5 text-base font-semibold text-secondary-foreground">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-secondary-foreground">
              <UploadCloud className="h-4 w-4" strokeWidth={1.75} />
            </span>
            Upload-based cloud splitters
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-foreground">
            <Clock className="h-3.5 w-3.5" strokeWidth={1.75} /> ~18–25 minutes
          </span>
        </div>
        <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-surface">
          <motion.div
            initial={prefersReducedMotion ? { width: '92%' } : { width: 0 }}
            whileInView={{ width: '92%' }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.32, delay: 0.08, ease: 'easeOut' }}
            className="h-full rounded-full bg-border-blue"
          />
        </div>
        <p className="mt-3 text-xs text-secondary-foreground">
          1.5 GB upload + server queue + re-encode + download every clip back
        </p>
      </div>
    </div>
  );
}

export function PrivacyShieldSvg() {
  return (
    <div className="relative flex items-center justify-center">
      <svg
        viewBox="0 0 220 220"
        fill="none"
        className="relative h-52 w-52 sm:h-60 sm:w-60"
        aria-hidden="true"
      >
        <circle cx="110" cy="110" r="96" stroke="#BFDBFE" strokeWidth="1.5" strokeDasharray="6 6" />
        <circle cx="110" cy="110" r="72" stroke="#DBEAFE" strokeWidth="1.5" />
        <path
          d="M110 34L168 58V106C168 144.5 143.2 177.8 110 188C76.8 177.8 52 144.5 52 106V58L110 34Z"
          fill="#FFFFFF"
          stroke="#2563EB"
          strokeWidth="2.5"
        />
        <path
          d="M92 110L104 122L130 96"
          stroke="#2563EB"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
