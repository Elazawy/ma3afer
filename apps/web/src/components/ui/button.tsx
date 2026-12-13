import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 max-w-full rounded-full text-center border font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-white hover:bg-pressed',
        outline:
          'border-field bg-canvas text-ink hover:border-accent hover:text-accent',
        inverted:
          'border-transparent bg-contrast text-on-contrast hover:bg-primary hover:text-white',
      },
      size: {
        default: 'min-h-11 px-6 py-2.5 text-base',
        sm: 'min-h-11 px-4 py-1.5 text-sm',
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
