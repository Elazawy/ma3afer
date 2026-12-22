import type { Prisma } from '../generated/prisma/client';

function currentEntitlement(now: Date): Prisma.EntitlementWhereInput {
  return {
    revokedAt: null,
    supersededAt: null,
    expiresAt: { gt: now },
  };
}

export function validEntitlement(studentId: string, now: Date) {
  return { studentId, ...currentEntitlement(now) };
}

export function courseEntitlements(
  courseId: string,
  now: Date,
): Prisma.EntitlementWhereInput {
  return {
    ...currentEntitlement(now),
    student: { user: { role: 'STUDENT' } },
    OR: [
      { lecture: { isPublished: true, section: { courseId } } },
      { package: { courseId } },
    ],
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
    viewLimit: true,
    entitlements,
    packages: {
      where: { package: { courseId, entitlements: { some: where } } },
      select: { package: { select: { viewLimit: true, entitlements } } },
    },
  } satisfies Prisma.LectureSelect;
}

type LectureGrants = Prisma.LectureGetPayload<{
  select: ReturnType<typeof lectureGrants>;
}>;

// Access routes share a count. The most generous active limit wins, without
// adding allowances or letting an expired route extend the limit.
export function activeViewLimit(lecture: LectureGrants, now: Date) {
  const active = (grants: LectureGrants['entitlements']) =>
    grants.some(({ expiresAt }) => expiresAt > now);
  return Math.max(
    active(lecture.entitlements) ? lecture.viewLimit : 0,
    ...lecture.packages.map(({ package: pkg }) =>
      active(pkg.entitlements) ? pkg.viewLimit : 0,
    ),
  );
}

export function accessExpiry(lecture: LectureGrants) {
  const grants = [
    ...lecture.entitlements,
    ...lecture.packages.flatMap(({ package: pkg }) => pkg.entitlements),
  ];
  if (!grants.length) return undefined;
  return new Date(
    Math.max(...grants.map(({ expiresAt }) => expiresAt.getTime())),
  );
}
