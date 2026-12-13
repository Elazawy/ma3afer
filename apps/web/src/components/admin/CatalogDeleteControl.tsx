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
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-tint text-accent px-3 py-1.5">
      <span className="text-sm font-semibold text-muted">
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
