import type { AppMessages } from '@/i18n';
import type { CatalogApiResult } from '@/lib/api/admin-catalog';

export const adminFieldClassName =
  'w-full border-2 border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 font-body text-sm font-bold text-[var(--color-ink)] placeholder:text-[var(--color-ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ink)]';

export function buildOptionalSlug(rawSlug: string): string | undefined {
  const trimmed = rawSlug.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function buildOptionalSortOrder(
  rawSortOrder: string,
): number | undefined {
  const trimmed = rawSortOrder.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function formatCatalogApiError<T>(
  result: Extract<CatalogApiResult<T>, { ok: false }>,
  fallbackMessage: string,
  networkMessage: string,
): string {
  if (result.status === 0) {
    return networkMessage;
  }
  return result.message ?? fallbackMessage;
}

export async function runCatalogAction<T>(params: {
  key: string;
  setBusyKey: (key: string | null) => void;
  commonCopy: AppMessages['adminCatalog']['common'];
  onFeedback: (feedback: {
    error?: string | null;
    notice?: string | null;
  }) => void;
  onCatalogMutated: () => Promise<void>;
  action: () => Promise<CatalogApiResult<T>>;
  successNotice: string;
  onSuccess?: () => void;
  onFailure?: () => void;
}): Promise<void> {
  params.onFeedback({ error: null, notice: null });
  params.setBusyKey(params.key);
  try {
    const result = await params.action();
    if (!result.ok) {
      params.onFailure?.();
      params.onFeedback({
        error: formatCatalogApiError(
          result,
          params.commonCopy.actionFailedError,
          params.commonCopy.networkError,
        ),
      });
      return;
    }

    params.onSuccess?.();
    await params.onCatalogMutated();
    params.onFeedback({ notice: params.successNotice });
  } finally {
    params.setBusyKey(null);
  }
}
