import {
  MAX_TEACHER_APPLICATION_SELECTIONS,
  type NationalIdMimeType,
  type TeacherApplication,
  type TeacherApplicationSelectionInput,
  type TeachingPermissionItem,
} from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export const TEACHER_PROFILE_SELECT = {
  bio: true,
  introVideoUrl: true,
} satisfies Prisma.TeacherProfileSelect;
export const EMPTY_TEACHER_PROFILE = {
  bio: null,
  introVideoUrl: null,
} as const;

export const APPLICATION_INCLUDE = {
  requestedSelections: {
    include: {
      subject: true,
      grade: true,
    },
    orderBy: [
      { grade: { sortOrder: 'asc' } },
      { subject: { sortOrder: 'asc' } },
      { subject: { nameAr: 'asc' } },
    ],
  },
} satisfies Prisma.TeacherApplicationInclude;

export const ADMIN_APPLICATION_INCLUDE = {
  ...APPLICATION_INCLUDE,
  user: {
    select: {
      id: true,
      email: true,
      displayName: true,
      avatarUrl: true,
    },
  },
  reviewedBy: {
    select: {
      id: true,
      email: true,
      displayName: true,
    },
  },
} satisfies Prisma.TeacherApplicationInclude;

export const TEACHING_PERMISSION_INCLUDE = {
  subject: true,
  grade: true,
} satisfies Prisma.TeachingPermissionInclude;

export const TEACHING_PERMISSION_ORDER_BY = [
  { grade: { sortOrder: 'asc' } },
  { subject: { sortOrder: 'asc' } },
  { subject: { nameAr: 'asc' } },
] satisfies Prisma.TeachingPermissionOrderByWithRelationInput[];

export type TeacherApplicationRecord = Prisma.TeacherApplicationGetPayload<{
  include: typeof APPLICATION_INCLUDE;
}>;

export type AdminTeacherApplicationRecord =
  Prisma.TeacherApplicationGetPayload<{
    include: typeof ADMIN_APPLICATION_INCLUDE;
  }>;

export type TeachingPermissionRecord = Prisma.TeachingPermissionGetPayload<{
  include: typeof TEACHING_PERMISSION_INCLUDE;
}>;

export type PrismaDbClient = PrismaService | Prisma.TransactionClient;

export function selectionPairKey(subjectId: string, gradeId: string): string {
  return `${subjectId.toLowerCase()}:${gradeId.toLowerCase()}`;
}

export function deduplicateSelections(
  selections: readonly TeacherApplicationSelectionInput[],
): TeacherApplicationSelectionInput[] {
  const seen = new Set<string>();
  const unique: TeacherApplicationSelectionInput[] = [];
  for (const item of selections) {
    if (unique.length >= MAX_TEACHER_APPLICATION_SELECTIONS) {
      break;
    }
    const key = selectionPairKey(item.subjectId, item.gradeId);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push({ subjectId: item.subjectId, gradeId: item.gradeId });
    }
  }
  return unique;
}

export async function resolveValidSubjectGradeKeys(
  db: PrismaDbClient,
  pairs: ReadonlyArray<{ subjectId: string; gradeId: string }>,
): Promise<Set<string>> {
  if (pairs.length === 0) {
    return new Set<string>();
  }

  const uniquePairs = deduplicateSelections(pairs);
  const matchingOfferings = await db.subjectOffering.findMany({
    where: {
      OR: uniquePairs.map((pair) => ({
        subjectId: pair.subjectId,
        gradeId: pair.gradeId,
      })),
    },
    select: {
      subjectId: true,
      gradeId: true,
    },
  });

  return new Set(
    matchingOfferings.map((row) =>
      selectionPairKey(row.subjectId, row.gradeId),
    ),
  );
}

export async function lockUserForUpdate(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

export function toTeacherApplication(
  record: TeacherApplicationRecord,
  validPairKeys: ReadonlySet<string>,
): TeacherApplication {
  const hasNationalId =
    record.nationalIdStorageKey !== null &&
    record.nationalIdFileName !== null &&
    record.nationalIdMimeType !== null &&
    record.nationalIdSizeBytes !== null &&
    record.nationalIdUploadedAt !== null;

  return {
    id: record.id,
    status: record.status,
    phone: record.phone,
    yearsOfExperience: record.yearsOfExperience,
    sampleVideoUrl: record.sampleVideoUrl,
    nationalIdDocument: hasNationalId
      ? {
          fileName: record.nationalIdFileName!,
          mimeType: record.nationalIdMimeType as NationalIdMimeType,
          sizeBytes: record.nationalIdSizeBytes!,
          uploadedAt: record.nationalIdUploadedAt!.toISOString(),
        }
      : null,
    requestedSelections: record.requestedSelections.map((selection) => ({
      subjectId: selection.subjectId,
      gradeId: selection.gradeId,
      subject: {
        id: selection.subject.id,
        slug: selection.subject.slug,
        nameAr: selection.subject.nameAr,
        sortOrder: selection.subject.sortOrder,
      },
      grade: {
        id: selection.grade.id,
        slug: selection.grade.slug,
        nameAr: selection.grade.nameAr,
        sortOrder: selection.grade.sortOrder,
      },
      isCatalogValid: validPairKeys.has(
        selectionPairKey(selection.subjectId, selection.gradeId),
      ),
    })),
    submittedAt: record.submittedAt ? record.submittedAt.toISOString() : null,
    phoneVerified: record.phoneVerified,
    phoneVerifiedAt: record.phoneVerifiedAt
      ? record.phoneVerifiedAt.toISOString()
      : null,
    reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
    rejectionReason: record.rejectionReason,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toTeachingPermissionItem(
  record: TeachingPermissionRecord,
): TeachingPermissionItem {
  return {
    id: record.id,
    subjectId: record.subjectId,
    gradeId: record.gradeId,
    subject: {
      id: record.subject.id,
      slug: record.subject.slug,
      nameAr: record.subject.nameAr,
      sortOrder: record.subject.sortOrder,
    },
    grade: {
      id: record.grade.id,
      slug: record.grade.slug,
      nameAr: record.grade.nameAr,
      sortOrder: record.grade.sortOrder,
    },
    grantedAt: record.createdAt.toISOString(),
  };
}
