export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'ma3afer-theme';
export const THEME_CHANGE_EVENT = 'ma3afer-theme-change';
export const PWA_LIGHT_THEME_COLOR = '#DC2028';
export const PWA_DARK_THEME_COLOR = '#18191E';

export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');var m=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var t=s==='dark'||s==='light'?s:(m?'dark':'light');document.documentElement.dataset.theme=t;var c=t==='dark'?'${PWA_DARK_THEME_COLOR}':'${PWA_LIGHT_THEME_COLOR}';var metas=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<metas.length;i++){metas[i].setAttribute('content',c);}}catch(e){}})();`;

function isThemeMode(value: string | null | undefined): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

export function getStoredThemePreference(): ThemeMode | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeMode(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function getSystemThemePreference(): ThemeMode {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function readActiveTheme(): ThemeMode {
  if (typeof document === 'undefined') {
    return 'light';
  }
  const attr = document.documentElement.dataset.theme;
  if (isThemeMode(attr)) {
    return attr;
  }
  return getStoredThemePreference() ?? getSystemThemePreference();
}

function syncThemeColorMeta(theme: ThemeMode): void {
  if (typeof document === 'undefined') {
    return;
  }
  const nextColor =
    theme === 'dark' ? PWA_DARK_THEME_COLOR : PWA_LIGHT_THEME_COLOR;
  const metas = document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  metas.forEach((meta) => {
    meta.setAttribute('content', nextColor);
  });
}

export function applyTheme(
  theme: ThemeMode,
  options: { persist?: boolean } = {},
): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.dataset.theme = theme;
  syncThemeColorMeta(theme);

  if (options.persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota or private-mode restrictions.
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT));
  }
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = readActiveTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next, { persist: true });
  return next;
}

export function subscribeToTheme(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleThemeChange = (): void => {
    onStoreChange();
  };

  const handleStorage = (event: StorageEvent): void => {
    if (event.key !== THEME_STORAGE_KEY) {
      return;
    }
    const next = isThemeMode(event.newValue)
      ? event.newValue
      : getSystemThemePreference();
    document.documentElement.dataset.theme = next;
    syncThemeColorMeta(next);
    onStoreChange();
  };

  const mediaQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const handleMediaChange = (event: MediaQueryListEvent): void => {
    if (getStoredThemePreference() !== null) {
      return;
    }
    const next: ThemeMode = event.matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    syncThemeColorMeta(next);
    onStoreChange();
  };

  window.addEventListener(THEME_CHANGE_EVENT, handleThemeChange);
  window.addEventListener('storage', handleStorage);
  mediaQuery?.addEventListener('change', handleMediaChange);

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange);
    window.removeEventListener('storage', handleStorage);
    mediaQuery?.removeEventListener('change', handleMediaChange);
  };
}
