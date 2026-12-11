const MAX_USER_AGENT_LENGTH = 512;

/**
 * Normalizes and truncates an optional HTTP User-Agent string.
 */
export function normalizeUserAgent(userAgent?: string | null): string | null {
  const trimmed = userAgent?.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.slice(0, MAX_USER_AGENT_LENGTH);
}

function detectBrowser(ua: string): string | null {
  if (/Edg\//i.test(ua)) {
    return 'Edge';
  }
  if (/OPR\/|Opera/i.test(ua)) {
    return 'Opera';
  }
  if (/Firefox\/|FxiOS\//i.test(ua)) {
    return 'Firefox';
  }
  if (/Chrome\/|CriOS\//i.test(ua)) {
    return 'Chrome';
  }
  if (/Safari\//i.test(ua)) {
    return 'Safari';
  }
  return null;
}

function detectPlatform(ua: string): string | null {
  if (/iPhone/i.test(ua)) {
    return 'iPhone';
  }
  if (/iPad/i.test(ua)) {
    return 'iPad';
  }
  if (/Android/i.test(ua)) {
    return 'Android';
  }
  if (/Windows NT/i.test(ua)) {
    return 'Windows';
  }
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return 'macOS';
  }
  if (/Linux/i.test(ua)) {
    return 'Linux';
  }
  return null;
}

/**
 * Formats a concise human-readable device label from an HTTP User-Agent header.
 */
export function formatDeviceLabel(userAgent?: string | null): string {
  const normalized = normalizeUserAgent(userAgent);
  if (!normalized) {
    return 'متصفح غير معروف';
  }

  const browser = detectBrowser(normalized);
  const platform = detectPlatform(normalized);

  if (browser && platform) {
    return `${browser} · ${platform}`;
  }
  if (browser) {
    return browser;
  }
  if (platform) {
    return `متصفح · ${platform}`;
  }
  return 'متصفح ويب';
}
