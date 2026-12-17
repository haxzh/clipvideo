import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-semibold transition-all duration-150 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 disabled:hover:translate-y-0 active:translate-y-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-white shadow-soft-sm hover:bg-primary-hover active:bg-primary-pressed',
        onBlue: 'bg-white text-primary shadow-soft-sm hover:bg-tint',
        secondary: 'border border-primary bg-white text-primary hover:bg-tint',
        outline:
          'border border-border-blue bg-white text-foreground hover:border-primary hover:bg-surface',
        ghost: 'text-secondary-foreground hover:bg-tint hover:text-primary',
        destructive: 'bg-deep text-white hover:bg-primary-pressed',
        link: 'text-primary underline-offset-4 hover:underline motion-safe:hover:translate-y-0',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 px-3.5 text-xs',
        lg: 'h-12 px-6 text-[15px]',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { buttonVariants };
