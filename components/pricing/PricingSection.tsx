'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { calcYearlySavingsPercent, formatCurrency } from '@/lib/utils';
import type { PlanRecord } from '@/lib/types';

interface PricingSectionProps {
  plans: PlanRecord[];
  currentPlanId?: string | null;
  onSelectPlan?: (plan: PlanRecord, cycle: 'monthly' | 'yearly') => void;
  loadingPlanId?: string | null;
}

export default function PricingSection({
  plans,
  currentPlanId,
  onSelectPlan,
  loadingPlanId,
}: PricingSectionProps) {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('yearly');

  const proPlan = plans.find((p) => p.monthlyPrice > 0 && p.yearlyPrice > 0);
  const maxSavings = proPlan
    ? calcYearlySavingsPercent(proPlan.monthlyPrice, proPlan.yearlyPrice)
    : 33;

  return (
    <div className="space-y-12">
      {/* Monthly / Yearly Animated Toggle */}
      <div className="flex flex-col items-center justify-center gap-3">
        <div className="relative inline-flex items-center rounded-full border border-border bg-surface p-1">
          {(['monthly', 'yearly'] as const).map((item) => {
            const active = cycle === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCycle(item)}
                className={`relative z-10 rounded-full px-6 py-2 text-sm font-semibold transition-colors duration-200 ${
                  active ? 'text-primary-foreground' : 'text-secondary-foreground hover:text-foreground'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="pricing-cycle-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded-full bg-primary shadow-sm"
                  />
                )}
                {item === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            );
          })}
        </div>
        {maxSavings > 0 && (
          <Badge variant="gold" className="px-3.5 py-1">
            Save {maxSavings}% with yearly billing
          </Badge>
        )}
      </div>

      {/* 3 Plan Cards — Middle Popular Card Highlighted with Gold Badge & Mint Border Glow */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {plans.map((plan) => {
          const isFree = plan.monthlyPrice === 0 && plan.yearlyPrice === 0;
          const isPopular = Boolean(plan.badge && plan.badge.toLowerCase().includes('popular'));
          const isCurrent = currentPlanId === plan.id;
          const price = cycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
          const perMonth =
            cycle === 'yearly' && plan.yearlyPrice > 0
              ? Math.round(plan.yearlyPrice / 12)
              : plan.monthlyPrice;

          return (
            <div
              key={plan.id}
              className={`glass-panel relative flex flex-col justify-between rounded-panel p-8 transition-all duration-200 ${
                isPopular
                  ? 'border-primary/60 shadow-mint ring-1 ring-primary/30'
                  : 'hover:border-primary/30'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-foreground">{plan.name}</h3>
                  {plan.badge && (
                    <Badge variant={isPopular ? 'gold' : 'secondary'}>{plan.badge}</Badge>
                  )}
                </div>
                <p className="mt-2 min-h-[40px] text-sm text-secondary-foreground">{plan.tagline}</p>

                <div className="mt-6 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-extrabold tracking-tight text-foreground">
                    {isFree ? '₹0' : formatCurrency(perMonth, plan.currency)}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {isFree ? 'forever' : '/month'}
                  </span>
                </div>
                {!isFree && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {cycle === 'yearly'
                      ? `${formatCurrency(price, plan.currency)} billed yearly`
                      : 'Billed monthly · Cancel anytime'}
                  </p>
                )}

                <ul className="mt-7 space-y-3 text-sm text-secondary-foreground">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                      <span className="text-foreground">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                {isCurrent ? (
                  <Button variant="outline" className="w-full" disabled>
                    Current plan
                  </Button>
                ) : isFree ? (
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/#splitter">Start splitting free</Link>
                  </Button>
                ) : onSelectPlan ? (
                  <Button
                    className="w-full"
                    variant={isPopular ? 'default' : 'secondary'}
                    disabled={loadingPlanId === plan.id}
                    onClick={() => onSelectPlan(plan, cycle)}
                  >
                    <Sparkles className="h-4 w-4" strokeWidth={1.5} />
                    {loadingPlanId === plan.id ? 'Opening Razorpay…' : `Upgrade to ${plan.name}`}
                  </Button>
                ) : (
                  <Button
                    asChild
                    className="w-full"
                    variant={isPopular ? 'default' : 'secondary'}
                  >
                    <Link href={`/billing?upgrade=${plan.id}&cycle=${cycle}`}>
                      <Sparkles className="h-4 w-4" strokeWidth={1.5} />
                      Choose {plan.name}
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Trust & Refund note */}
      <div className="flex flex-wrap items-center justify-center gap-6 rounded-card border border-border bg-surface/60 px-6 py-4 text-xs text-secondary-foreground">
        <span className="inline-flex items-center gap-2 font-semibold text-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" strokeWidth={1.5} />
          Secure payments by Razorpay (UPI, Cards, Netbanking)
        </span>
        <span className="text-muted-foreground">·</span>
        <span>7-day no-questions-asked refund</span>
        <span className="text-muted-foreground">·</span>
        <span>GST-ready PDF invoices</span>
      </div>
    </div>
  );
}
