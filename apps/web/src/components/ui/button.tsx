import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap border-2 font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'border-[var(--color-border)] bg-[var(--color-flare-action)] text-[var(--color-on-flare)] hover:bg-[var(--color-flare-slab)] hover:text-[var(--color-cyan-display)]',
        outline:
          'border-[var(--color-border)] bg-transparent text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-canvas)]',
        inverted:
          'border-[var(--color-cyan-display)] bg-[var(--color-on-flare)] text-[var(--color-cyan-display)] hover:bg-[var(--color-flare-action)] hover:text-[var(--color-on-flare)]',
      },
      size: {
        default: 'min-h-11 px-6 py-2.5 text-base',
        sm: 'min-h-9 px-4 py-1.5 text-sm',
        lg: 'min-h-13 px-8 py-3 text-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ButtonProps): React.JSX.Element {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
