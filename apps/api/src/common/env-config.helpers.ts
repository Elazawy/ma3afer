function parseValidHttpUrl(candidate: string, envName: string): string {
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`${envName} must be a valid HTTP(S) URL: "${candidate}"`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`${envName} must use https:// or http://: "${candidate}"`);
  }
  return parsed.toString().replace(/\/+$/, '');
}

/**
 * Parses an optional HTTP(S) URL environment variable, returning `undefined` when blank.
 */
export function normalizeOptionalHttpUrl(
  raw: string | undefined,
  envName: string,
): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return undefined;
  }
  return parseValidHttpUrl(trimmed, envName);
}

/**
 * Parses a required HTTP(S) URL environment variable with a default fallback.
 */
export function normalizeHttpUrl(
  raw: string | undefined,
  fallback: string,
  envName: string,
): string {
  const candidate = raw?.trim() || fallback;
  return parseValidHttpUrl(candidate, envName);
}

/**
 * Parses a bounded integer environment variable with a default fallback.
 */
export function parseIntegerRange(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
  envName: string,
): number {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return fallback;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`${envName} must be an integer, received: "${trimmed}"`);
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < min || parsed > max) {
    throw new Error(
      `${envName} must be between ${min} and ${max}, received: ${parsed}`,
    );
  }
  return parsed;
}
