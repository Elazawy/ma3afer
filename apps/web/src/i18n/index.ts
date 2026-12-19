import { DEFAULT_LOCALE, type Locale } from './config';
import { arMessages } from './messages/ar';
import type { AppMessages } from './types';

export {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  getLocaleDirection,
  type Locale,
} from './config';
export type { AppMessages } from './types';

const MESSAGES_BY_LOCALE: Record<Locale, AppMessages> = {
  ar: arMessages,
};

const INTL_LOCALE_BY_APP_LOCALE: Record<Locale, string> = {
  ar: 'ar-EG',
};

const timestampFormatterCache = new Map<Locale, Intl.DateTimeFormat>();

function getTimestampFormatter(locale: Locale): Intl.DateTimeFormat {
  const cached = timestampFormatterCache.get(locale);
  if (cached !== undefined) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat(INTL_LOCALE_BY_APP_LOCALE[locale], {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Cairo',
  });
  timestampFormatterCache.set(locale, formatter);
  return formatter;
}

export function getMessages(locale: Locale = DEFAULT_LOCALE): AppMessages {
  return MESSAGES_BY_LOCALE[locale];
}

export function formatLocalizedDate(
  day: string,
  locale: Locale = DEFAULT_LOCALE,
) {
  return new Date(day).toLocaleDateString(INTL_LOCALE_BY_APP_LOCALE[locale], {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
}

export function formatLocalizedTimestamp(
  isoTimestamp: string,
  locale: Locale = DEFAULT_LOCALE,
): string | null {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return getTimestampFormatter(locale).format(date);
}
