import { BadRequestException } from '@nestjs/common';
import { ONBOARDING_ERROR_CODES } from '@ma3afer/shared';

export interface SafeParseSchema<T> {
  safeParse(input: unknown):
    | { readonly success: true; readonly data: T }
    | {
        readonly success: false;
        readonly error: {
          readonly issues: ReadonlyArray<{
            readonly path: ReadonlyArray<PropertyKey>;
            readonly message: string;
          }>;
        };
      };
}

/**
 * Validates an unknown payload using a Zod schema, throwing a structured
 * Arabic `BadRequestException` with per-field validation messages on failure.
 */
export function parseWithZod<T>(schema: SafeParseSchema<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const fieldKey =
      issue.path.length > 0 ? issue.path.map(String).join('.') : '_root';
    if (!(fieldKey in fieldErrors)) {
      fieldErrors[fieldKey] = issue.message;
    }
  }

  const firstMessage =
    result.error.issues[0]?.message ?? 'البيانات المدخلة غير صالحة.';

  throw new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    code: ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
    message: firstMessage,
    fieldErrors,
  });
}
