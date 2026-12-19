import { randomBytes } from 'node:crypto';

// Each character carries five random bits. Omit visually ambiguous I, O, 0 and 1.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateCode(prefix: 'RC' | 'CC'): string {
  const chars = Array.from(
    randomBytes(20),
    (byte) => alphabet[byte % alphabet.length],
  );
  return prefix + '-' + chars.join('').match(/.{5}/g)!.join('-');
}
