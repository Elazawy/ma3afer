import { deviceIdentifierSchema } from '@ma3afer/shared';

const STORAGE_KEY = 'ma3afer_device_id';
let fallbackDeviceId: string | null = null;

function generateUuidFallback(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Returns a persistent browser device identifier stored in `localStorage`.
 * Must only be invoked client-side (e.g. inside `useEffect` or event handlers).
 */
export function getOrCreateBrowserDeviceId(): string {
  if (typeof window === 'undefined') {
    return fallbackDeviceId ?? (fallbackDeviceId = generateUuidFallback());
  }

  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing) {
      const parsed = deviceIdentifierSchema.safeParse(existing);
      if (parsed.success) {
        return parsed.data;
      }
    }

    const created = generateUuidFallback();
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    return fallbackDeviceId ?? (fallbackDeviceId = generateUuidFallback());
  }
}
