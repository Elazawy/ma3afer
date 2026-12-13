import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CATALOG_ERROR_CODES,
  associateGradeTrackInputSchema,
  createGradeInputSchema,
  createSubjectInputSchema,
  createSubjectOfferingInputSchema,
  createTrackInputSchema,
  listSubjectOfferingsQuerySchema,
  updateGradeInputSchema,
  updateSubjectInputSchema,
  updateSubjectOfferingInputSchema,
  updateTrackInputSchema,
  type AcademicCatalogResponse,
  type AdminGradeItem,
  type AdminGradesResponse,
  type AdminSubjectItem,
  type AdminSubjectOfferingItem,
  type AdminSubjectOfferingsResponse,
  type AdminSubjectsResponse,
  type AdminTrackItem,
  type AdminTracksResponse,
  type CatalogDeleteResponse,
  type CatalogErrorCode,
  type GradeTrackDeleteResponse,
  type GradeTrackSubjectsResponse,
  type SubjectItem,
  type TeachingCatalogResponse,
} from '@ma3afer/shared';
import { parseWithZod } from '../common/zod-validation';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface PrismaErrorMeta {
  code?: string;
  constraint?: string;
}

function getPrismaErrorMeta(error: unknown): PrismaErrorMeta {
  if (!error || typeof error !== 'object') {
    return {};
  }
  const record = error as {
    code?: unknown;
    cause?: unknown;
    meta?: {
      constraint?: unknown;
      driverAdapterError?: { cause?: { constraint?: { index?: unknown } } };
    };
  };
  const code =
    typeof record.code === 'string'
      ? record.code
      : record.cause &&
          typeof record.cause === 'object' &&
          typeof (record.cause as { code?: unknown }).code === 'string'
        ? (record.cause as { code: string }).code
        : undefined;

  const adapterConstraint = record.meta?.driverAdapterError?.cause?.constraint;
  const constraint =
    typeof record.meta?.constraint === 'string'
      ? record.meta.constraint
      : typeof adapterConstraint?.index === 'string'
        ? adapterConstraint.index
        : undefined;

  return { code, constraint };
}

function generateCatalogSlug(prefix: 'grade' | 'track' | 'subject'): string {
  return `${prefix}-${randomBytes(4).toString('hex')}`;
}

function throwCatalogError(
  status: 400 | 404 | 409,
  code: CatalogErrorCode,
  message: string,
): never {
  if (status === 400) {
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      code,
      message,
    });
  }
  if (status === 404) {
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code,
      message,
    });
  }
  throw new ConflictException({
    statusCode: 409,
    error: 'Conflict',
    code,
    message,
  });
}

function throwNotFound(message: string): never {
  throwCatalogError(404, CATALOG_ERROR_CODES.CATALOG_NOT_FOUND, message);
}

function throwDuplicate(message: string): never {
  throwCatalogError(409, CATALOG_ERROR_CODES.CATALOG_DUPLICATE, message);
}

function throwInUse(message: string): never {
  throwCatalogError(409, CATALOG_ERROR_CODES.CATALOG_IN_USE, message);
}

function throwInvalidGradeTrackPairing(message: string): never {
  throwCatalogError(
    400,
    CATALOG_ERROR_CODES.INVALID_GRADE_TRACK_PAIRING,
    message,
  );
}

function handleSubjectOfferingWriteError(error: unknown): never {
  const { code, constraint } = getPrismaErrorMeta(error);
  if (code === 'P2002') {
    throwDuplicate('هذه المادة مضافة بالفعل كمقرر لهذا الصف والشعبة.');
  }
  if (code === 'P2003') {
    if (constraint?.includes('subject_id')) {
      throwNotFound('المادة الدراسية المطلوبة غير موجودة.');
    }
    throwInvalidGradeTrackPairing(
      'الربط بين الصف الدراسي والشعبة أو المسار المحدد غير متاح في الكتالوج.',
    );
  }
  throw error;
}

const ADMIN_GRADE_INCLUDE = {
  _count: {
    select: {
      studentProfiles: true,
      subjectOfferings: true,
    },
  },
  gradeTracks: {
    orderBy: [{ sortOrder: 'asc' }, { track: { sortOrder: 'asc' } }],
    include: {
      track: true,
      _count: {
        select: {
          studentProfiles: true,
          subjectOfferings: true,
        },
      },
    },
  },
} satisfies Prisma.GradeInclude;

type AdminGradeRecord = Prisma.GradeGetPayload<{
  include: typeof ADMIN_GRADE_INCLUDE;
}>;

const ADMIN_TRACK_INCLUDE = {
  _count: {
    select: {
      gradeTracks: true,
      studentProfiles: true,
      subjectOfferings: true,
    },
  },
} satisfies Prisma.TrackInclude;

type AdminTrackRecord = Prisma.TrackGetPayload<{
  include: typeof ADMIN_TRACK_INCLUDE;
}>;

function toAdminGradeItem(grade: AdminGradeRecord): AdminGradeItem {
  return {
    id: grade.id,
    slug: grade.slug,
    nameAr: grade.nameAr,
    sortOrder: grade.sortOrder,
    studentCount: grade._count.studentProfiles,
    subjectOfferingCount: grade._count.subjectOfferings,
    tracks: grade.gradeTracks.map((gt) => ({
      id: gt.track.id,
      slug: gt.track.slug,
      nameAr: gt.track.nameAr,
      system: gt.track.system,
      sortOrder: gt.sortOrder,
      studentCount: gt._count.studentProfiles,
      subjectOfferingCount: gt._count.subjectOfferings,
    })),
  };
}

function toAdminTrackItem(track: AdminTrackRecord): AdminTrackItem {
  return {
    id: track.id,
    slug: track.slug,
    nameAr: track.nameAr,
    system: track.system,
    sortOrder: track.sortOrder,
    gradeCount: track._count.gradeTracks,
    studentCount: track._count.studentProfiles,
    subjectOfferingCount: track._count.subjectOfferings,
  };
}

const ADMIN_SUBJECT_INCLUDE = {
  _count: {
    select: {
      subjectOfferings: true,
    },
  },
} satisfies Prisma.SubjectInclude;

type AdminSubjectRecord = Prisma.SubjectGetPayload<{
  include: typeof ADMIN_SUBJECT_INCLUDE;
}>;

const ADMIN_SUBJECT_OFFERING_INCLUDE = {
  subject: true,
  grade: true,
  gradeTrack: {
    include: {
      track: true,
    },
  },
} satisfies Prisma.SubjectOfferingInclude;

type AdminSubjectOfferingRecord = Prisma.SubjectOfferingGetPayload<{
  include: typeof ADMIN_SUBJECT_OFFERING_INCLUDE;
}>;

function toAdminSubjectItem(subject: AdminSubjectRecord): AdminSubjectItem {
  return {
    id: subject.id,
    slug: subject.slug,
    nameAr: subject.nameAr,
    sortOrder: subject.sortOrder,
    offeringCount: subject._count.subjectOfferings,
  };
}

function toAdminSubjectOfferingItem(
  offering: AdminSubjectOfferingRecord,
): AdminSubjectOfferingItem {
  return {
    id: offering.id,
    subjectId: offering.subjectId,
    gradeId: offering.gradeId,
    trackId: offering.trackId,
    sortOrder: offering.sortOrder,
    subject: {
      id: offering.subject.id,
      slug: offering.subject.slug,
      nameAr: offering.subject.nameAr,
      sortOrder: offering.subject.sortOrder,
    },
    grade: {
      id: offering.grade.id,
      slug: offering.grade.slug,
      nameAr: offering.grade.nameAr,
      sortOrder: offering.grade.sortOrder,
    },
    track: {
      id: offering.gradeTrack.track.id,
      slug: offering.gradeTrack.track.slug,
      nameAr: offering.gradeTrack.track.nameAr,
      system: offering.gradeTrack.track.system,
      sortOrder: offering.gradeTrack.sortOrder,
    },
  };
}

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns the ordered Egyptian General Secondary & Baccalaureate Grades with their Tracks.
   */
  async getAcademicCatalog(): Promise<AcademicCatalogResponse> {
    const grades = await this.prisma.grade.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        gradeTracks: {
          orderBy: [{ sortOrder: 'asc' }, { track: { sortOrder: 'asc' } }],
          include: { track: true },
        },
      },
    });

    return {
      grades: grades.map((grade) => ({
        id: grade.id,
        slug: grade.slug,
        nameAr: grade.nameAr,
        sortOrder: grade.sortOrder,
        tracks: grade.gradeTracks.map((gt) => ({
          id: gt.track.id,
          slug: gt.track.slug,
          nameAr: gt.track.nameAr,
          system: gt.track.system,
          sortOrder: gt.sortOrder,
        })),
      })),
    };
  }

  /**
   * Returns the ordered Subjects currently offered for a valid Grade and Track pairing.
   */
  async getGradeTrackSubjects(
    gradeId: string,
    trackId: string,
  ): Promise<GradeTrackSubjectsResponse> {
    const gradeTrack = await this.prisma.gradeTrack.findUnique({
      where: {
        gradeId_trackId: {
          gradeId,
          trackId,
        },
      },
      include: {
        grade: true,
        track: true,
        subjectOfferings: {
          orderBy: [
            { sortOrder: 'asc' },
            { subject: { sortOrder: 'asc' } },
            { subject: { nameAr: 'asc' } },
          ],
          include: {
            subject: true,
          },
        },
      },
    });

    if (!gradeTrack) {
      throwNotFound('الربط بين الصف الدراسي والشعبة المطلوبة غير موجود.');
    }

    return {
      grade: {
        id: gradeTrack.grade.id,
        slug: gradeTrack.grade.slug,
        nameAr: gradeTrack.grade.nameAr,
        sortOrder: gradeTrack.grade.sortOrder,
      },
      track: {
        id: gradeTrack.track.id,
        slug: gradeTrack.track.slug,
        nameAr: gradeTrack.track.nameAr,
        system: gradeTrack.track.system,
        sortOrder: gradeTrack.sortOrder,
      },
      subjects: gradeTrack.subjectOfferings.map((offering) => ({
        id: offering.subject.id,
        slug: offering.subject.slug,
        nameAr: offering.subject.nameAr,
        sortOrder: offering.sortOrder,
      })),
    };
  }

  /**
   * Returns all Grades paired with deduplicated Subjects currently offered
   * via at least one Subject Offering for Teacher Application selection.
   */
  async getTeachingCatalog(): Promise<TeachingCatalogResponse> {
    const grades = await this.prisma.grade.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        subjectOfferings: {
          orderBy: [
            { sortOrder: 'asc' },
            { subject: { sortOrder: 'asc' } },
            { subject: { nameAr: 'asc' } },
          ],
          include: {
            subject: true,
          },
        },
      },
    });

    return {
      grades: grades.map((grade) => {
        const seenSubjects = new Map<string, SubjectItem>();
        for (const offering of grade.subjectOfferings) {
          if (!seenSubjects.has(offering.subjectId)) {
            seenSubjects.set(offering.subjectId, {
              id: offering.subject.id,
              slug: offering.subject.slug,
              nameAr: offering.subject.nameAr,
              sortOrder: offering.subject.sortOrder,
            });
          }
        }
        return {
          id: grade.id,
          slug: grade.slug,
          nameAr: grade.nameAr,
          sortOrder: grade.sortOrder,
          subjects: [...seenSubjects.values()],
        };
      }),
    };
  }

  /**
   * Lists all Grades along with their paired Tracks and real usage counts for Admin management.
   */
  async listAdminGrades(): Promise<AdminGradesResponse> {
    const grades = await this.prisma.grade.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: ADMIN_GRADE_INCLUDE,
    });
    return {
      grades: grades.map(toAdminGradeItem),
    };
  }

  /**
   * Creates a new Grade in the academic catalog.
   */
  async createGrade(rawBody: unknown): Promise<AdminGradeItem> {
    const input = parseWithZod(createGradeInputSchema, rawBody);

    try {
      const grade = await this.prisma.$transaction(async (tx) => {
        const sortOrder =
          input.sortOrder ??
          ((await tx.grade.aggregate({ _max: { sortOrder: true } }))._max
            .sortOrder ?? 0) + 1;

        return tx.grade.create({
          data: {
            nameAr: input.nameAr,
            slug: input.slug ?? generateCatalogSlug('grade'),
            sortOrder,
          },
          include: ADMIN_GRADE_INCLUDE,
        });
      });

      return toAdminGradeItem(grade);
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2002') {
        throwDuplicate('يوجد صف دراسي مسجّل بنفس المعرّف المختصر (slug) بالفعل.');
      }
      throw error;
    }
  }

  /**
   * Updates an existing Grade's name, slug, or sort order.
   */
  async updateGrade(
    gradeId: string,
    rawBody: unknown,
  ): Promise<AdminGradeItem> {
    const input = parseWithZod(updateGradeInputSchema, rawBody);

    try {
      const updated = await this.prisma.grade.update({
        where: { id: gradeId },
        data: {
          ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.sortOrder !== undefined
            ? { sortOrder: input.sortOrder }
            : {}),
        },
        include: ADMIN_GRADE_INCLUDE,
      });
      return toAdminGradeItem(updated);
    } catch (error) {
      const { code } = getPrismaErrorMeta(error);
      if (code === 'P2025') {
        throwNotFound('الصف الدراسي المطلوب غير موجود.');
      }
      if (code === 'P2002') {
        throwDuplicate('يوجد صف دراسي مسجّل بنفس المعرّف المختصر (slug) بالفعل.');
      }
      throw error;
    }
  }

  /**
   * Deletes an unused Grade. Refuses with an actionable 409 if referenced by
   * any Student profile or Subject Offering.
   */
  async deleteGrade(gradeId: string): Promise<CatalogDeleteResponse> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const grade = await tx.grade.findUnique({
          where: { id: gradeId },
          include: {
            _count: {
              select: {
                studentProfiles: true,
                subjectOfferings: true,
                teacherApplicationSelections: true,
                teachingPermissions: true,
              },
            },
          },
        });
        if (!grade) {
          throwNotFound('الصف الدراسي المطلوب غير موجود.');
        }

        if (grade._count.studentProfiles > 0) {
          throwInUse(
            `لا يمكن حذف الصف الدراسي "${grade.nameAr}" لوجود ${grade._count.studentProfiles} ملف طالب مرتبط به. يمكنك تعديل اسمه أو ترتيبه بدلاً من الحذف للحفاظ على بيانات الطلاب.`,
          );
        }

        if (grade._count.subjectOfferings > 0) {
          throwInUse(
            `لا يمكن حذف الصف الدراسي "${grade.nameAr}" لوجود ${grade._count.subjectOfferings} مقرر مادة مرتبط به. يرجى إزالة المقررات المرتبطة أولاً قبل الحذف.`,
          );
        }

        if (grade._count.teacherApplicationSelections > 0) {
          throwInUse(
            `لا يمكن حذف الصف الدراسي "${grade.nameAr}" لوجود ${grade._count.teacherApplicationSelections} طلب انضمام معلم مرتبط به.`,
          );
        }

        if (grade._count.teachingPermissions > 0) {
          throwInUse(
            `لا يمكن حذف الصف الدراسي "${grade.nameAr}" لوجود ${grade._count.teachingPermissions} صلاحية تدريس مرتبطة به.`,
          );
        }

        await tx.grade.delete({ where: { id: gradeId } });
      });
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2003') {
        throwInUse(
          'لا يمكن حذف هذا الصف الدراسي لارتباطه بملفات طلاب أو مقررات مواد أو طلبات معلمين قائمة.',
        );
      }
      throw error;
    }

    return { deleted: true, id: gradeId };
  }

  /**
   * Lists all Tracks with their pairing and usage counts for Admin management.
   */
  async listAdminTracks(): Promise<AdminTracksResponse> {
    const tracks = await this.prisma.track.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: ADMIN_TRACK_INCLUDE,
    });
    return {
      tracks: tracks.map(toAdminTrackItem),
    };
  }

  /**
   * Creates a new Track in the academic catalog.
   */
  async createTrack(rawBody: unknown): Promise<AdminTrackItem> {
    const input = parseWithZod(createTrackInputSchema, rawBody);

    try {
      const track = await this.prisma.$transaction(async (tx) => {
        const sortOrder =
          input.sortOrder ??
          ((await tx.track.aggregate({ _max: { sortOrder: true } }))._max
            .sortOrder ?? 0) + 1;

        return tx.track.create({
          data: {
            nameAr: input.nameAr,
            slug: input.slug ?? generateCatalogSlug('track'),
            system: input.system,
            sortOrder,
          },
          include: ADMIN_TRACK_INCLUDE,
        });
      });

      return toAdminTrackItem(track);
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2002') {
        throwDuplicate(
          'توجد شعبة أو مسار مسجّل بنفس المعرّف المختصر (slug) بالفعل.',
        );
      }
      throw error;
    }
  }

  /**
   * Updates an existing Track's name, slug, academic system, or sort order.
   */
  async updateTrack(
    trackId: string,
    rawBody: unknown,
  ): Promise<AdminTrackItem> {
    const input = parseWithZod(updateTrackInputSchema, rawBody);

    try {
      const updated = await this.prisma.track.update({
        where: { id: trackId },
        data: {
          ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.system !== undefined ? { system: input.system } : {}),
          ...(input.sortOrder !== undefined
            ? { sortOrder: input.sortOrder }
            : {}),
        },
        include: ADMIN_TRACK_INCLUDE,
      });
      return toAdminTrackItem(updated);
    } catch (error) {
      const { code } = getPrismaErrorMeta(error);
      if (code === 'P2025') {
        throwNotFound('الشعبة أو المسار المطلوب غير موجود.');
      }
      if (code === 'P2002') {
        throwDuplicate(
          'توجد شعبة أو مسار مسجّل بنفس المعرّف المختصر (slug) بالفعل.',
        );
      }
      throw error;
    }
  }

  /**
   * Deletes an unused Track. Refuses with an actionable 409 if referenced by
   * any Student profile or Subject Offering.
   */
  async deleteTrack(trackId: string): Promise<CatalogDeleteResponse> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const track = await tx.track.findUnique({
          where: { id: trackId },
          include: {
            _count: {
              select: { studentProfiles: true, subjectOfferings: true },
            },
          },
        });
        if (!track) {
          throwNotFound('الشعبة أو المسار المطلوب غير موجود.');
        }

        if (track._count.studentProfiles > 0) {
          throwInUse(
            `لا يمكن حذف الشعبة أو المسار "${track.nameAr}" لوجود ${track._count.studentProfiles} ملف طالب مرتبط به. يمكنك تعديل اسمه بدلاً من الحذف للحفاظ على بيانات الطلاب.`,
          );
        }

        if (track._count.subjectOfferings > 0) {
          throwInUse(
            `لا يمكن حذف الشعبة أو المسار "${track.nameAr}" لوجود ${track._count.subjectOfferings} مقرر مادة مرتبط به. يرجى إزالة المقررات المرتبطة أولاً قبل الحذف.`,
          );
        }

        await tx.track.delete({ where: { id: trackId } });
      });
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2003') {
        throwInUse(
          'لا يمكن حذف هذه الشعبة أو المسار لارتباطها بملفات طلاب أو مقررات مواد قائمة.',
        );
      }
      throw error;
    }

    return { deleted: true, id: trackId };
  }

  /**
   * Associates an existing Track with an existing Grade.
   */
  async associateTrackWithGrade(
    gradeId: string,
    rawBody: unknown,
  ): Promise<AdminGradeItem> {
    const input = parseWithZod(associateGradeTrackInputSchema, rawBody);

    try {
      const grade = await this.prisma.$transaction(async (tx) => {
        const existingGrade = await tx.grade.findUnique({
          where: { id: gradeId },
          select: { id: true },
        });
        if (!existingGrade) {
          throwNotFound('الصف الدراسي المطلوب غير موجود.');
        }

        const existingTrack = await tx.track.findUnique({
          where: { id: input.trackId },
          select: { id: true },
        });
        if (!existingTrack) {
          throwNotFound('الشعبة أو المسار المطلوب غير موجود.');
        }

        const sortOrder =
          input.sortOrder ??
          ((
            await tx.gradeTrack.aggregate({
              where: { gradeId },
              _max: { sortOrder: true },
            })
          )._max.sortOrder ?? 0) + 1;

        await tx.gradeTrack.create({
          data: {
            gradeId,
            trackId: input.trackId,
            sortOrder,
          },
        });

        return tx.grade.findUniqueOrThrow({
          where: { id: gradeId },
          include: ADMIN_GRADE_INCLUDE,
        });
      });

      return toAdminGradeItem(grade);
    } catch (error) {
      const { code } = getPrismaErrorMeta(error);
      if (code === 'P2002') {
        throwDuplicate('هذا المسار مرتبط بالفعل بهذا الصف الدراسي.');
      }
      if (code === 'P2003') {
        throwNotFound('الصف الدراسي أو الشعبة المطلوبة غير موجودة.');
      }
      throw error;
    }
  }

  /**
   * Disassociates an unused Track from a Grade. Refuses with an actionable 409
   * if referenced by any Student profile or Subject Offering.
   */
  async disassociateTrackFromGrade(
    gradeId: string,
    trackId: string,
  ): Promise<GradeTrackDeleteResponse> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const gradeTrack = await tx.gradeTrack.findUnique({
          where: { gradeId_trackId: { gradeId, trackId } },
          include: {
            grade: { select: { nameAr: true } },
            track: { select: { nameAr: true } },
            _count: {
              select: { studentProfiles: true, subjectOfferings: true },
            },
          },
        });
        if (!gradeTrack) {
          throwNotFound('الربط بين الصف الدراسي والشعبة المطلوبة غير موجود.');
        }

        if (gradeTrack._count.studentProfiles > 0) {
          throwInUse(
            `لا يمكن فك ارتباط "${gradeTrack.track.nameAr}" من "${gradeTrack.grade.nameAr}" لوجود ${gradeTrack._count.studentProfiles} ملف طالب مسجّل عليه. يظل الربط محفوظاً لحماية ملفات الطلاب.`,
          );
        }

        if (gradeTrack._count.subjectOfferings > 0) {
          throwInUse(
            `لا يمكن فك ارتباط "${gradeTrack.track.nameAr}" من "${gradeTrack.grade.nameAr}" لوجود ${gradeTrack._count.subjectOfferings} مقرر مادة مسجّل عليه. يرجى إزالة المقررات المرتبطة بهذا الربط أولاً.`,
          );
        }

        await tx.gradeTrack.delete({
          where: { gradeId_trackId: { gradeId, trackId } },
        });
      });
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2003') {
        throwInUse(
          'لا يمكن فك هذا الربط بين الصف الدراسي والشعبة لارتباطه بملفات طلاب أو مقررات مواد قائمة.',
        );
      }
      throw error;
    }

    return { deleted: true, gradeId, trackId };
  }

  /**
   * Lists all Subjects with their Subject Offering counts for Admin management.
   */
  async listAdminSubjects(): Promise<AdminSubjectsResponse> {
    const subjects = await this.prisma.subject.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: ADMIN_SUBJECT_INCLUDE,
    });
    return {
      subjects: subjects.map(toAdminSubjectItem),
    };
  }

  /**
   * Creates a new Subject in the academic catalog.
   */
  async createSubject(rawBody: unknown): Promise<AdminSubjectItem> {
    const input = parseWithZod(createSubjectInputSchema, rawBody);

    try {
      const subject = await this.prisma.$transaction(async (tx) => {
        const sortOrder =
          input.sortOrder ??
          ((await tx.subject.aggregate({ _max: { sortOrder: true } }))._max
            .sortOrder ?? 0) + 1;

        return tx.subject.create({
          data: {
            nameAr: input.nameAr,
            slug: input.slug ?? generateCatalogSlug('subject'),
            sortOrder,
          },
          include: ADMIN_SUBJECT_INCLUDE,
        });
      });

      return toAdminSubjectItem(subject);
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2002') {
        throwDuplicate('توجد مادة مسجلة بنفس المعرّف المختصر (slug) بالفعل.');
      }
      throw error;
    }
  }

  /**
   * Updates an existing Subject's name, slug, or sort order.
   */
  async updateSubject(
    subjectId: string,
    rawBody: unknown,
  ): Promise<AdminSubjectItem> {
    const input = parseWithZod(updateSubjectInputSchema, rawBody);

    try {
      const updated = await this.prisma.subject.update({
        where: { id: subjectId },
        data: {
          ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.sortOrder !== undefined
            ? { sortOrder: input.sortOrder }
            : {}),
        },
        include: ADMIN_SUBJECT_INCLUDE,
      });
      return toAdminSubjectItem(updated);
    } catch (error) {
      const { code } = getPrismaErrorMeta(error);
      if (code === 'P2025') {
        throwNotFound('المادة الدراسية المطلوبة غير موجودة.');
      }
      if (code === 'P2002') {
        throwDuplicate('توجد مادة مسجلة بنفس المعرّف المختصر (slug) بالفعل.');
      }
      throw error;
    }
  }

  /**
   * Deletes an unused Subject. Refuses with an actionable 409 if referenced by Subject Offerings.
   */
  async deleteSubject(subjectId: string): Promise<CatalogDeleteResponse> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const subject = await tx.subject.findUnique({
          where: { id: subjectId },
          include: {
            _count: {
              select: {
                subjectOfferings: true,
                teacherApplicationSelections: true,
                teachingPermissions: true,
              },
            },
          },
        });
        if (!subject) {
          throwNotFound('المادة الدراسية المطلوبة غير موجودة.');
        }

        if (subject._count.subjectOfferings > 0) {
          throwInUse(
            `لا يمكن حذف المادة "${subject.nameAr}" لوجود ${subject._count.subjectOfferings} مقرر مرتبط بها. يرجى إزالة مقررات المادة المرتبطة أولاً.`,
          );
        }

        if (subject._count.teacherApplicationSelections > 0) {
          throwInUse(
            `لا يمكن حذف المادة "${subject.nameAr}" لوجود ${subject._count.teacherApplicationSelections} طلب انضمام معلم مرتبط بها.`,
          );
        }

        if (subject._count.teachingPermissions > 0) {
          throwInUse(
            `لا يمكن حذف المادة "${subject.nameAr}" لوجود ${subject._count.teachingPermissions} صلاحية تدريس مرتبطة بها.`,
          );
        }

        await tx.subject.delete({ where: { id: subjectId } });
      });
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2003') {
        throwInUse(
          'لا يمكن حذف هذه المادة لارتباطها بمقررات مواد أو طلبات معلمين قائمة.',
        );
      }
      throw error;
    }

    return { deleted: true, id: subjectId };
  }

  /**
   * Lists Subject Offerings for Admin management, optionally filtered by Grade, Track, or Subject.
   */
  async listAdminSubjectOfferings(
    rawQuery: unknown,
  ): Promise<AdminSubjectOfferingsResponse> {
    const query = parseWithZod(listSubjectOfferingsQuerySchema, rawQuery);

    const offerings = await this.prisma.subjectOffering.findMany({
      where: {
        ...(query.gradeId ? { gradeId: query.gradeId } : {}),
        ...(query.trackId ? { trackId: query.trackId } : {}),
        ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      },
      orderBy: [
        { grade: { sortOrder: 'asc' } },
        { gradeTrack: { sortOrder: 'asc' } },
        { sortOrder: 'asc' },
        { createdAt: 'asc' },
      ],
      include: ADMIN_SUBJECT_OFFERING_INCLUDE,
    });

    return {
      offerings: offerings.map(toAdminSubjectOfferingItem),
    };
  }

  /**
   * Creates a Subject Offering for a valid Grade-Track pairing.
   */
  async createSubjectOffering(
    rawBody: unknown,
  ): Promise<AdminSubjectOfferingItem> {
    const input = parseWithZod(createSubjectOfferingInputSchema, rawBody);

    try {
      const offering = await this.prisma.$transaction(async (tx) => {
        const subject = await tx.subject.findUnique({
          where: { id: input.subjectId },
          select: { id: true },
        });
        if (!subject) {
          throwNotFound('المادة الدراسية المطلوبة غير موجودة.');
        }

        const gradeTrack = await tx.gradeTrack.findUnique({
          where: {
            gradeId_trackId: {
              gradeId: input.gradeId,
              trackId: input.trackId,
            },
          },
          select: { gradeId: true },
        });
        if (!gradeTrack) {
          throwInvalidGradeTrackPairing(
            'الربط بين الصف الدراسي والشعبة أو المسار المحدد غير متاح في الكتالوج.',
          );
        }

        const sortOrder =
          input.sortOrder ??
          ((
            await tx.subjectOffering.aggregate({
              where: { gradeId: input.gradeId, trackId: input.trackId },
              _max: { sortOrder: true },
            })
          )._max.sortOrder ?? 0) + 1;

        return tx.subjectOffering.create({
          data: {
            subjectId: input.subjectId,
            gradeId: input.gradeId,
            trackId: input.trackId,
            sortOrder,
          },
          include: ADMIN_SUBJECT_OFFERING_INCLUDE,
        });
      });

      return toAdminSubjectOfferingItem(offering);
    } catch (error) {
      handleSubjectOfferingWriteError(error);
    }
  }

  /**
   * Updates an existing Subject Offering's target Subject, Grade-Track pairing, or sort order.
   */
  async updateSubjectOffering(
    offeringId: string,
    rawBody: unknown,
  ): Promise<AdminSubjectOfferingItem> {
    const input = parseWithZod(updateSubjectOfferingInputSchema, rawBody);

    try {
      const offering = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.subjectOffering.findUnique({
          where: { id: offeringId },
          include: {
            _count: { select: { courses: true } },
          },
        });
        if (!existing) {
          throwNotFound('مقرر المادة المطلوب غير موجود.');
        }

        const nextSubjectId = input.subjectId ?? existing.subjectId;
        const nextGradeId = input.gradeId ?? existing.gradeId;
        const nextTrackId = input.trackId ?? existing.trackId;

        if (
          existing._count.courses > 0 &&
          (nextSubjectId !== existing.subjectId ||
            nextGradeId !== existing.gradeId ||
            nextTrackId !== existing.trackId)
        ) {
          throwInUse(
            `لا يمكن تعديل المادة أو الصف أو الشعبة لمقرر المادة لوجود ${existing._count.courses} كورس مرتبط به.`,
          );
        }

        if (nextSubjectId !== existing.subjectId) {
          const subject = await tx.subject.findUnique({
            where: { id: nextSubjectId },
            select: { id: true },
          });
          if (!subject) {
            throwNotFound('المادة الدراسية المطلوبة غير موجودة.');
          }
        }

        if (
          nextGradeId !== existing.gradeId ||
          nextTrackId !== existing.trackId
        ) {
          const gradeTrack = await tx.gradeTrack.findUnique({
            where: {
              gradeId_trackId: {
                gradeId: nextGradeId,
                trackId: nextTrackId,
              },
            },
            select: { gradeId: true },
          });
          if (!gradeTrack) {
            throwInvalidGradeTrackPairing(
              'الربط بين الصف الدراسي والشعبة أو المسار المحدد غير متاح في الكتالوج.',
            );
          }
        }

        return tx.subjectOffering.update({
          where: { id: offeringId },
          data: {
            subjectId: nextSubjectId,
            gradeId: nextGradeId,
            trackId: nextTrackId,
            ...(input.sortOrder !== undefined
              ? { sortOrder: input.sortOrder }
              : {}),
          },
          include: ADMIN_SUBJECT_OFFERING_INCLUDE,
        });
      });

      return toAdminSubjectOfferingItem(offering);
    } catch (error) {
      handleSubjectOfferingWriteError(error);
    }
  }

  /**
   * Deletes a Subject Offering.
   */
  async deleteSubjectOffering(
    offeringId: string,
  ): Promise<CatalogDeleteResponse> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const existing = await tx.subjectOffering.findUnique({
          where: { id: offeringId },
          include: {
            _count: { select: { courses: true } },
          },
        });
        if (!existing) {
          throwNotFound('مقرر المادة المطلوب غير موجود.');
        }
        if (existing._count.courses > 0) {
          throwInUse(
            `لا يمكن حذف مقرر المادة لوجود ${existing._count.courses} كورس مرتبط به. يظل المقرر محفوظاً لحماية الكورسات القائمة.`,
          );
        }

        await tx.subjectOffering.delete({ where: { id: offeringId } });
      });
    } catch (error) {
      if (getPrismaErrorMeta(error).code === 'P2003') {
        throwInUse('لا يمكن حذف مقرر المادة لارتباطه ببيانات أخرى قائمة.');
      }
      throw error;
    }

    return { deleted: true, id: offeringId };
  }
}
