'use client';

import { RotateCcw } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface LectureItemRetryInputProps {
  id: string;
  accept: string;
  title: string;
  label: string;
  disabled: boolean;
  onSelect: (file: File) => void;
}

export function LectureItemRetryInput({
  id,
  accept,
  title,
  label,
  disabled,
  onSelect,
}: LectureItemRetryInputProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
        disabled ? 'pointer-events-none opacity-50' : 'cursor-pointer',
      )}
    >
      <RotateCcw className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      <input
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-label={`${label}: ${title}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onSelect(file);
        }}
        className="sr-only"
      />
    </label>
  );
}
