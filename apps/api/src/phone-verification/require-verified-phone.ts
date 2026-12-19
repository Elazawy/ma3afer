import { ForbiddenException } from '@nestjs/common';
import { normalizeEgyptianPhone } from '@ma3afer/shared';
import type { Prisma, StudentProfile } from '../generated/prisma/client';

type PhoneFields = Pick<
  StudentProfile,
  'phone' | 'verifiedPhone' | 'phoneVerified'
>;

export function studentPhone(profile: PhoneFields) {
  const phone = normalizeEgyptianPhone(profile.phone);
  return {
    phone,
    phoneVerified: profile.phoneVerified && profile.verifiedPhone === phone,
  };
}

/** Call before changing a payment, code or Entitlement in this transaction. */
export async function requireVerifiedPhone(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const [profile] = await tx.$queryRaw<PhoneFields[]>`
    SELECT phone, phone_verified AS "phoneVerified", verified_phone AS "verifiedPhone"
    FROM student_profiles
    WHERE user_id = ${userId}::uuid
    FOR SHARE
  `;
  const verified = profile && studentPhone(profile);
  if (!verified?.phoneVerified) {
    throw new ForbiddenException({
      statusCode: 403,
      code: 'VERIFIED_PHONE_REQUIRED',
      message: 'وثّق رقم هاتفك أولاً لإتمام هذه العملية.',
    });
  }
  return verified.phone;
}
