import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-2 border-2 px-3 py-1 text-xs font-bold tracking-normal',
  {
    variants: {
      variant: {
        default:
          'border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-ink)]',
        flare:
          'border-[var(--color-border)] bg-[var(--color-flare-action)] text-[var(--color-on-flare)]',
        ink: 'border-[var(--color-border)] bg-[var(--color-surface-inverted)] text-[var(--color-on-inverted)]',
        alert:
          'border-[var(--color-border)] bg-[var(--color-flare-slab)] text-[var(--color-cyan-display)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({
  className,
  variant,
  ...props
}: BadgeProps): React.JSX.Element {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
