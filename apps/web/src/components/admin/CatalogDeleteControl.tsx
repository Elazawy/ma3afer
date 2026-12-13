'use client';

import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';

interface CatalogDeleteControlProps {
  commonCopy: AppMessages['adminCatalog']['common'];
  confirming: boolean;
  deleting: boolean;
  onStartConfirm: () => void;
  onCancelConfirm: () => void;
  onConfirmDelete: () => void;
}

export function CatalogDeleteControl({
  commonCopy,
  confirming,
  deleting,
  onStartConfirm,
  onCancelConfirm,
  onConfirmDelete,
}: CatalogDeleteControlProps): React.JSX.Element {
  if (!confirming) {
    return (
      <Button size="sm" variant="outline" onClick={onStartConfirm}>
        <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{commonCopy.deleteCta}</span>
      </Button>
    );
  }

  return (
    <div className="flare-surface flex flex-wrap items-center gap-2 border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-3 py-1.5">
      <span className="text-xs font-extrabold">
        {commonCopy.confirmDeleteLabel}
      </span>
      <Button
        size="sm"
        variant="inverted"
        disabled={deleting}
        onClick={onConfirmDelete}
      >
        {deleting ? commonCopy.deletingLabel : commonCopy.confirmDeleteAction}
      </Button>
      <Button size="sm" variant="outline" onClick={onCancelConfirm}>
        {commonCopy.cancelCta}
      </Button>
    </div>
  );
}
