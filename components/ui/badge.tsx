import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-tight transition-colors',
  {
    variants: {
      variant: {
        default: 'border-border-blue bg-tint text-primary',
        solid: 'border-transparent bg-primary text-white',
        onBlue: 'border-transparent bg-white text-primary',
        secondary: 'border-border bg-surface text-secondary-foreground',
        outline: 'border-border-blue bg-white text-foreground',
        destructive: 'border-border-blue bg-tint text-deep',
        /* Transitional aliases mapped strictly to white & blue until Steps 2-4 cleanup */
        gold: 'border-border-blue bg-tint text-primary',
        success: 'border-border-blue bg-tint text-primary',
        warning: 'border-border-blue bg-surface text-deep',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
