import type { Prisma } from '../generated/prisma/client';

export function validEntitlement(
  studentId: string,
  now: Date,
): Prisma.EntitlementWhereInput {
  return {
    studentId,
    revokedAt: null,
    supersededAt: null,
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  };
}

// Resolve membership at read time. A Package grants one Entitlement,
// regardless of the number of Lectures it currently contains.
export function entitledLectures(
  studentId: string,
  now: Date,
): Prisma.LectureWhereInput {
  const entitlements = { some: validEntitlement(studentId, now) };
  return {
    OR: [
      { entitlements },
      { packages: { some: { package: { entitlements } } } },
    ],
  };
}
