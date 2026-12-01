export const SUPPORTED_LOCALES = ['ar'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'ar';

const RTL_LOCALES: ReadonlySet<Locale> = new Set(['ar']);

export function getLocaleDirection(locale: Locale): 'rtl' | 'ltr' {
  return RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
}
