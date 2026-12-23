import { z } from 'zod';

export type EgyptianPhone = string & { readonly __brand: 'EgyptianPhone' };

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;
const EGYPTIAN_MOBILE_PATTERN = /^(?:\+20|0020|20|0)(1[0125]\d{8})$/;

export function toAsciiDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (char) => {
    const code = char.charCodeAt(0);
    const offset =
      code >= EXTENDED_ARABIC_INDIC_ZERO
        ? EXTENDED_ARABIC_INDIC_ZERO
        : ARABIC_INDIC_ZERO;
    return String(code - offset);
  });
}

/**
 * Normalizes an Egyptian mobile number to canonical E.164 (`+201XXXXXXXXX`).
 * Supports `010`, `011`, `012`, and `015` prefixes in local or international form,
 * including Arabic-Indic numerals and common formatting punctuation.
 */
export function normalizeEgyptianPhone(input: string): EgyptianPhone {
  const cleaned = toAsciiDigits(input).replace(/[\s\-().]/g, '');
  const match = EGYPTIAN_MOBILE_PATTERN.exec(cleaned);
  if (!match) {
    throw new Error(`Invalid Egyptian mobile number: "${input}"`);
  }
  return `+20${match[1]}` as EgyptianPhone;
}

/**
 * Returns whether the input is a valid Egyptian mobile number.
 */
export function isValidEgyptianPhone(input: string): boolean {
  try {
    normalizeEgyptianPhone(input);
    return true;
  } catch {
    return false;
  }
}

export const EGYPTIAN_PHONE_ERROR_AR =
  'يرجى إدخال رقم هاتف مصري صحيح يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً.';

function createEgyptianPhoneSchema(errorMessage: string) {
  return z.string().transform((value, ctx): EgyptianPhone => {
    try {
      return normalizeEgyptianPhone(value);
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: errorMessage,
      });
      return z.NEVER;
    }
  });
}

/**
 * Zod schema validating an Egyptian mobile number and normalizing it to E.164 (`+201XXXXXXXXX`).
 */
export const egyptianPhoneSchema = createEgyptianPhoneSchema(
  'Invalid Egyptian mobile number',
);

/**
 * Zod schema validating an Egyptian mobile number with an Arabic validation message.
 */
export const egyptianPhoneArSchema = createEgyptianPhoneSchema(
  EGYPTIAN_PHONE_ERROR_AR,
);

export const PHONE_CODE_LENGTH = 6;

export const phoneVerificationSchema = z.object({
  profileId: z.uuid(),
  phone: egyptianPhoneArSchema,
  phoneVerified: z.boolean(),
});

export const confirmPhoneSchema = z.object({
  code: z
    .string()
    .transform(toAsciiDigits)
    .refine(
      (value) => value.length === PHONE_CODE_LENGTH && /^[0-9]+$/.test(value),
      'أدخل رمز التحقق المكوّن من ٦ أرقام.',
    ),
});

export const PHONE_REVIEW_ACTIONS = [
  'CORRECT_CLAIMANT',
  'CORRECT_HOLDER',
  'RELEASE',
] as const;
const phoneClaimFields = {
  claimId: z.uuid(),
  claimantId: z.uuid(),
  holderId: z.uuid(),
  phone: egyptianPhoneArSchema,
  action: z.enum(PHONE_REVIEW_ACTIONS),
};

export const resolvePhoneConflictSchema = z
  .strictObject({
    ...phoneClaimFields,
    replacementPhone: egyptianPhoneArSchema.optional(),
  })
  .refine(
    (input) =>
      (input.action === 'RELEASE') === (input.replacementPhone === undefined),
    'راجع قرار تصحيح الرقم.',
  )
  .refine(
    (input) => input.phone !== input.replacementPhone,
    'أدخل رقمًا مختلفًا.',
  );
export type ResolvePhoneConflict = z.infer<typeof resolvePhoneConflictSchema>;

export const phoneReviewSchema = z.object({
  ...phoneClaimFields,
  adminId: z.uuid(),
  reviewedAt: z.iso.datetime(),
  replacementPhone: egyptianPhoneArSchema.nullable(),
});
export type PhoneReview = z.infer<typeof phoneReviewSchema>;
