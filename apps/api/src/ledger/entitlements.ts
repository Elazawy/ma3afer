import type { Prisma } from '../generated/prisma/client';

export function validEntitlement(
  studentId: string,
  now: Date,
): Prisma.EntitlementWhereInput {
  return {
    studentId,
    revokedAt: null,
    supersededAt: null,
    expiresAt: { gt: now },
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

// Read these alongside a published Lecture in the same snapshot as its items.
// The longest surviving route determines how long the Student can study.
export function lectureGrants(studentId: string, now: Date, courseId?: string) {
  const where = validEntitlement(studentId, now);
  const entitlements = { where, select: { expiresAt: true } };
  return {
    entitlements,
    packages: {
      where: { package: { courseId, entitlements: { some: where } } },
      select: { package: { select: { entitlements } } },
    },
  } satisfies Prisma.LectureSelect;
}

export function accessExpiry(
  lecture: Prisma.LectureGetPayload<{
    select: ReturnType<typeof lectureGrants>;
  }>,
) {
  const grants = [
    ...lecture.entitlements,
    ...lecture.packages.flatMap(({ package: pkg }) => pkg.entitlements),
  ];
  if (!grants.length) return undefined;
  return new Date(
    Math.max(...grants.map(({ expiresAt }) => expiresAt.getTime())),
  );
}
