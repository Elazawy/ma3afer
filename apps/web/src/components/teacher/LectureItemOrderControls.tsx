'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface LectureItemOrderCopy {
  moveItemUpLabel: string;
  moveItemDownLabel: string;
}

interface LectureItemOrderControlsProps {
  title: string;
  itemIndex: number;
  totalItems: number;
  disabled: boolean;
  moveUpLabel: string;
  moveDownLabel: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export function LectureItemOrderControls({
  title,
  itemIndex,
  totalItems,
  disabled,
  moveUpLabel,
  moveDownLabel,
  onMoveUp,
  onMoveDown,
}: LectureItemOrderControlsProps): React.JSX.Element {
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || itemIndex === 0}
        aria-label={`${moveUpLabel}: ${title}`}
        onClick={onMoveUp}
      >
        <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || itemIndex === totalItems - 1}
        aria-label={`${moveDownLabel}: ${title}`}
        onClick={onMoveDown}
      >
        <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </Button>
    </>
  );
}
