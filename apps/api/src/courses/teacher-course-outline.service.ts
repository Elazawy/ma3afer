import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  accessEndDate,
  rechargeDateInCairo,
  type SetAccessExpiry,
  type SetViewLimit,
  COURSE_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  FREE_PREVIEW_PRICE_FORBIDDEN_ERROR_AR,
  PAID_LECTURE_PRICE_REQUIRED_ERROR_AR,
  createCourseSectionInputSchema,
  saveCoursePackageInputSchema,
  type CoursePackage,
  createSectionLectureInputSchema,
  formatMinLecturePriceErrorAr,
  formatPiastersToEgpString,
  reorderCourseSectionsInputSchema,
  reorderSectionLecturesInputSchema,
  updateCourseSectionInputSchema,
  updateSectionLectureInputSchema,
  type CourseLectureMutationResponse,
  type CourseOutlineResponse,
  type CourseSectionMutationResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import { CourseStatus, type Prisma } from '../generated/prisma/client';
import { recordFirstPublicationAndNotifyStudents } from '../notifications/notify';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertApprovedTeacherInDb,
  lockOwnedCourseForUpdate,
} from './courses-db.helpers';
import {
  COURSE_LECTURE_INCLUDE,
  COURSE_PACKAGE_SELECT,
  toCoursePackage,
  COURSE_SECTION_INCLUDE,
  loadOrderedCourseSections,
  toCourseLecture,
  toCourseSection,
} from './courses.mapper';
import { defaultViewLimit, lockContentLimits } from './platform-settings';
import {
  applyTwoPhaseSortOrder,
  validateReorderPermutation,
} from './reorder.helpers';

@Injectable()
export class TeacherCourseOutlineService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async lockAndAssertCourseStatus(
    tx: Prisma.TransactionClient,
    teacherId: string,
    courseId: string,
    allowedStatuses: readonly CourseStatus[] = [CourseStatus.DRAFT],
    notEditableMessage = 'لا يمكن تعديل هيكل الكورس بعد خروجه من حالة المسودة.',
  ) {
    await assertApprovedTeacherInDb(tx, teacherId);
    await lockOwnedCourseForUpdate(tx, courseId, teacherId);

    const course = await tx.course.findFirst({
      where: { id: courseId, teacherId },
      select: { id: true, status: true, academicYear: true },
    });

    if (!course) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
        message: 'الكورس المطلوب غير موجود.',
      });
    }

    if (!allowedStatuses.includes(course.status)) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
        message: notEditableMessage,
      });
    }
    return course;
  }

  private async updatePaidTarget(
    tx: Prisma.TransactionClient,
    courseId: string,
    { targetType, targetId }: SetAccessExpiry | SetViewLimit,
    data: { viewLimit: number } | { accessEndOffsetDays: number },
  ) {
    const result =
      targetType === 'LECTURE'
        ? await tx.lecture.updateMany({
            where: { id: targetId, isFree: false, section: { courseId } },
            data,
          })
        : await tx.package.updateMany({
            where: { id: targetId, courseId },
            data,
          });
    if (!result.count)
      throw new NotFoundException(
        'المحاضرة أو الباقة غير متاحة في هذا الكورس.',
      );
    return data;
  }

  setViewLimit(teacherId: string, courseId: string, input: SetViewLimit) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(
        tx,
        teacherId,
        courseId,
        [CourseStatus.DRAFT, CourseStatus.PUBLISHED],
        'يمكن تعديل عدد المشاهدات في المسودات والكورسات المنشورة فقط.',
      );
      const contentLimits = await lockContentLimits(tx);
      const { minViewLimit, maxViewLimit } = contentLimits;
      const { viewLimit } = input;
      if (viewLimit < minViewLimit || viewLimit > maxViewLimit)
        throw new BadRequestException({
          statusCode: 400,
          message: 'اختر عدد مشاهدات ضمن الحدود المسموحة.',
          contentLimits,
        });
      return this.updatePaidTarget(tx, courseId, input, { viewLimit });
    });
  }

  async setAccessExpiry(
    teacherId: string,
    courseId: string,
    input: SetAccessExpiry,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const course = await this.lockAndAssertCourseStatus(
        tx,
        teacherId,
        courseId,
        [CourseStatus.DRAFT, CourseStatus.PUBLISHED],
        'يمكن تعديل مدة الوصول في المسودات والكورسات المنشورة فقط.',
      );
      const { accessEndsOn } = input;
      const contentLimits = await lockContentLimits(tx);
      const yearEnd = accessEndDate(course.academicYear);
      const accessEndOffsetDays =
        accessEndsOn === null
          ? 0
          : (Date.parse(accessEndsOn) - Date.parse(yearEnd)) / 86_400_000;
      if (
        accessEndOffsetDays < -contentLimits.maxEarlyExpiryDays ||
        accessEndOffsetDays > contentLimits.maxLateExpiryDays ||
        (accessEndsOn && accessEndsOn < rechargeDateInCairo(this.clock.now()))
      ) {
        throw new BadRequestException({
          statusCode: 400,
          message: 'اختر تاريخًا ضمن المدة المسموحة لم ينتهِ بعد.',
          contentLimits,
        });
      }
      return this.updatePaidTarget(tx, courseId, input, {
        accessEndOffsetDays,
      });
    });
  }

  async savePackage(
    teacherId: string,
    courseId: string,
    rawBody: unknown,
    packageId?: string,
  ): Promise<CoursePackage> {
    const { name, pricePiasters, lectureIds } = parseWithZod(
      saveCoursePackageInputSchema,
      rawBody,
    );
    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(
        tx,
        teacherId,
        courseId,
        [CourseStatus.DRAFT, CourseStatus.PUBLISHED],
        'يمكن تعديل الباقات في الكورسات المنشورة أو المسودات فقط.',
      );
      const limits = await lockContentLimits(tx);
      const { minPricePiasters } = limits;
      if (pricePiasters < minPricePiasters) {
        const message = `الحد الأدنى لسعر الباقة هو ${formatPiastersToEgpString(minPricePiasters)} ج.م.`;
        throw new BadRequestException({
          statusCode: 400,
          code: 'PACKAGE_PRICE_BELOW_MINIMUM',
          message,
          minPricePiasters,
          fieldErrors: { pricePiasters: message },
        });
      }
      const count = await tx.lecture.count({
        where: { id: { in: lectureIds }, section: { courseId } },
      });
      if (count !== lectureIds.length) {
        throw new BadRequestException('اختر محاضرات من هذا الكورس فقط.');
      }
      const create = lectureIds.map((lectureId) => ({ lectureId }));
      if (packageId) {
        const where = { id: packageId, courseId };
        // Serialize with the foreign-key check of any new Package Entitlement,
        // including one granted by a Content Code without a Purchase.
        const [existing] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM packages WHERE id = ${packageId}::uuid AND course_id = ${courseId}::uuid
          FOR UPDATE
        `;
        if (!existing) {
          throw new NotFoundException(
            'الباقة المطلوبة غير موجودة في هذا الكورس.',
          );
        }
        const protectedMember = await tx.packageLecture.findFirst({
          where: {
            packageId,
            lectureId: { notIn: lectureIds },
            package: { entitlements: { some: {} } },
          },
          select: { lectureId: true },
        });
        if (protectedMember) {
          throw new ConflictException({
            code: 'PACKAGE_REMOVAL_BLOCKED',
            message: 'لا يمكن حذف محاضرات من باقة سبق منح صلاحية الوصول إليها.',
          });
        }
        const updated = await tx.package.update({
          where,
          data: {
            name,
            pricePiasters,
            lectures: {
              deleteMany: { lectureId: { notIn: lectureIds } },
              createMany: { data: create, skipDuplicates: true },
            },
          },
          select: COURSE_PACKAGE_SELECT,
        });
        return toCoursePackage(updated);
      }
      const saved = await tx.package.create({
        data: {
          courseId,
          name,
          pricePiasters,
          lectures: { create },
          viewLimit: defaultViewLimit(limits),
        },
        select: COURSE_PACKAGE_SELECT,
      });
      return toCoursePackage(saved);
    });
  }

  private async assertOwnedCourseSection(
    tx: Prisma.TransactionClient,
    courseId: string,
    sectionId: string,
  ): Promise<void> {
    const section = await tx.section.findFirst({
      where: { id: sectionId, courseId },
      select: { id: true },
    });
    if (!section) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_OUTLINE_ERROR_CODES.SECTION_NOT_FOUND,
        message: 'الوحدة الدراسية المطلوبة غير موجودة في هذا الكورس.',
      });
    }
  }

  private resolveAndValidateLecturePricing(
    pricing: { isFree: boolean; pricePiasters: number | null },
    minPricePiasters?: number,
  ) {
    if (pricing.isFree) {
      if (pricing.pricePiasters !== null) {
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          code: COURSE_OUTLINE_ERROR_CODES.INVALID_LECTURE_PRICING,
          message: FREE_PREVIEW_PRICE_FORBIDDEN_ERROR_AR,
          fieldErrors: {
            pricePiasters: FREE_PREVIEW_PRICE_FORBIDDEN_ERROR_AR,
          },
        });
      }
      return { isFree: true, pricePiasters: null };
    }

    if (pricing.pricePiasters === null) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        code: COURSE_OUTLINE_ERROR_CODES.INVALID_LECTURE_PRICING,
        message: PAID_LECTURE_PRICE_REQUIRED_ERROR_AR,
        fieldErrors: {
          pricePiasters: PAID_LECTURE_PRICE_REQUIRED_ERROR_AR,
        },
      });
    }

    if (
      minPricePiasters !== undefined &&
      pricing.pricePiasters < minPricePiasters
    ) {
      const message = formatMinLecturePriceErrorAr(minPricePiasters);
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        code: COURSE_OUTLINE_ERROR_CODES.LECTURE_PRICE_BELOW_MINIMUM,
        message,
        minPricePiasters,
        fieldErrors: {
          pricePiasters: message,
        },
      });
    }

    return { isFree: false, pricePiasters: pricing.pricePiasters };
  }

  /**
   * Appends a new ordered Section to an owned `DRAFT` or `PUBLISHED` Course.
   */
  async createSection(
    teacherId: string,
    courseId: string,
    rawBody: unknown,
  ): Promise<CourseSectionMutationResponse> {
    const input = parseWithZod(createCourseSectionInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(
        tx,
        teacherId,
        courseId,
        [CourseStatus.DRAFT, CourseStatus.PUBLISHED],
        'يمكن إضافة وحدات جديدة فقط للكورس في حالة المسودة أو المنشور.',
      );

      const lastSection = await tx.section.findFirst({
        where: { courseId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      const nextSortOrder = (lastSection?.sortOrder ?? 0) + 1;

      const created = await tx.section.create({
        data: {
          courseId,
          title: input.title,
          sortOrder: nextSortOrder,
          createdAt: now,
          updatedAt: now,
        },
        include: COURSE_SECTION_INCLUDE,
      });

      await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });

      const sections = await loadOrderedCourseSections(tx, courseId);
      return {
        section: toCourseSection(created),
        sections,
      };
    });
  }

  /**
   * Renames an existing Section within an owned `DRAFT` Course.
   */
  async updateSection(
    teacherId: string,
    courseId: string,
    sectionId: string,
    rawBody: unknown,
  ): Promise<CourseSectionMutationResponse> {
    const input = parseWithZod(updateCourseSectionInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(tx, teacherId, courseId);
      await this.assertOwnedCourseSection(tx, courseId, sectionId);

      const updated = await tx.section.update({
        where: { id: sectionId },
        data: {
          title: input.title,
          updatedAt: now,
        },
        include: COURSE_SECTION_INCLUDE,
      });

      await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });

      const sections = await loadOrderedCourseSections(tx, courseId);
      return {
        section: toCourseSection(updated),
        sections,
      };
    });
  }

  /**
   * Atomically reorders all Sections of an owned `DRAFT` Course.
   */
  async reorderSections(
    teacherId: string,
    courseId: string,
    rawBody: unknown,
  ): Promise<CourseOutlineResponse> {
    const input = parseWithZod(reorderCourseSectionsInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(tx, teacherId, courseId);

      const existing = await tx.section.findMany({
        where: { courseId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, sortOrder: true },
      });

      const { changed, maxSortOrder } = validateReorderPermutation(
        existing,
        input.sectionIds,
        'قائمة الوحدات المرسلة لا تطابق وحدات الكورس الحالية.',
      );

      if (changed) {
        await applyTwoPhaseSortOrder(
          input.sectionIds,
          maxSortOrder,
          async (id, sortOrder, finalPhase) => {
            await tx.section.update({
              where: { id },
              data: finalPhase ? { sortOrder, updatedAt: now } : { sortOrder },
            });
          },
        );

        await tx.course.update({
          where: { id: courseId },
          data: { updatedAt: now },
        });
      }

      const sections = await loadOrderedCourseSections(tx, courseId);
      return { sections };
    });
  }

  /**
   * Appends a new ordered Lecture (Free Preview or paid) to a Section of an owned `DRAFT` or `PUBLISHED` Course.
   * New Lectures added to an already-published Course publish immediately (`isPublished: true`).
   */
  async createLecture(
    teacherId: string,
    courseId: string,
    sectionId: string,
    rawBody: unknown,
  ): Promise<CourseLectureMutationResponse> {
    const input = parseWithZod(createSectionLectureInputSchema, rawBody);
    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(
        tx,
        teacherId,
        courseId,
        [CourseStatus.DRAFT, CourseStatus.PUBLISHED],
        'يمكن إضافة محاضرات جديدة فقط للكورس في حالة المسودة أو المنشور.',
      );
      await this.assertOwnedCourseSection(tx, courseId, sectionId);

      const limits = await lockContentLimits(tx);
      const resolvedPricing = this.resolveAndValidateLecturePricing(
        {
          isFree: input.isFree,
          pricePiasters: input.pricePiasters ?? null,
        },
        limits.minPricePiasters,
      );

      const lastLecture = await tx.lecture.findFirst({
        where: { sectionId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      const nextSortOrder = (lastLecture?.sortOrder ?? 0) + 1;

      const now = this.clock.now();
      const created = await tx.lecture.create({
        data: {
          sectionId,
          title: input.title,
          viewLimit: defaultViewLimit(limits),
          isFree: resolvedPricing.isFree,
          pricePiasters: resolvedPricing.pricePiasters,
          sortOrder: nextSortOrder,
          isPublished: true,
          createdAt: now,
          updatedAt: now,
        },
        include: COURSE_LECTURE_INCLUDE,
      });

      const course = await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });
      await recordFirstPublicationAndNotifyStudents(
        tx,
        course,
        now,
        created.id,
      );

      const sections = await loadOrderedCourseSections(tx, courseId);
      return {
        lecture: toCourseLecture(created),
        sections,
      };
    });
  }

  /**
   * Updates a Lecture's title, Free Preview flag, or paid piaster price within an owned `DRAFT` Course.
   */
  async updateLecture(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    rawBody: unknown,
  ): Promise<CourseLectureMutationResponse> {
    const input = parseWithZod(updateSectionLectureInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(tx, teacherId, courseId);
      await this.assertOwnedCourseSection(tx, courseId, sectionId);

      const existing = await tx.lecture.findFirst({
        where: { id: lectureId, sectionId },
        select: { id: true, isFree: true, pricePiasters: true },
      });
      if (!existing) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: COURSE_OUTLINE_ERROR_CODES.LECTURE_NOT_FOUND,
          message: 'المحاضرة المطلوبة غير موجودة في هذه الوحدة.',
        });
      }

      const { quizGateItemId } = input;
      if (quizGateItemId !== undefined) {
        await tx.quiz.updateMany({
          where: { gateLectureId: lectureId },
          data: { gateLectureId: null },
        });
        if (quizGateItemId) {
          const selected = await tx.quiz.updateMany({
            where: {
              lectureItemId: quizGateItemId,
              lectureItem: { lectureId, type: 'QUIZ' },
            },
            data: { gateLectureId: lectureId },
          });
          if (!selected.count) {
            const message = 'اختر اختبارًا من هذه المحاضرة.';
            throw new BadRequestException({
              statusCode: 400,
              error: 'Bad Request',
              code: ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
              message,
              fieldErrors: { quizGateItemId: message },
            });
          }
        }
      }

      const nextIsFree = input.isFree ?? existing.isFree;
      let nextPricePiasters: number | null;
      if (input.isFree === true) {
        nextPricePiasters = null;
      } else if (nextIsFree) {
        nextPricePiasters =
          input.pricePiasters !== undefined ? input.pricePiasters : null;
      } else {
        nextPricePiasters =
          input.pricePiasters !== undefined
            ? input.pricePiasters
            : existing.pricePiasters;
      }

      const enforceMinPrice =
        input.isFree !== undefined || input.pricePiasters !== undefined;

      const limits = enforceMinPrice ? await lockContentLimits(tx) : undefined;
      const resolvedPricing = this.resolveAndValidateLecturePricing(
        {
          isFree: nextIsFree,
          pricePiasters: nextPricePiasters,
        },
        limits?.minPricePiasters,
      );

      const updated = await tx.lecture.update({
        where: { id: existing.id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          isFree: resolvedPricing.isFree,
          ...(resolvedPricing.isFree && { accessEndOffsetDays: 0 }),
          ...(limits &&
            existing.isFree &&
            !resolvedPricing.isFree && {
              viewLimit: defaultViewLimit(limits),
            }),
          pricePiasters: resolvedPricing.pricePiasters,
          updatedAt: now,
        },
        include: COURSE_LECTURE_INCLUDE,
      });

      await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });

      const sections = await loadOrderedCourseSections(tx, courseId);
      return {
        lecture: toCourseLecture(updated),
        sections,
      };
    });
  }

  /**
   * Atomically reorders all Lectures inside a Section of an owned `DRAFT` Course.
   */
  async reorderLectures(
    teacherId: string,
    courseId: string,
    sectionId: string,
    rawBody: unknown,
  ): Promise<CourseOutlineResponse> {
    const input = parseWithZod(reorderSectionLecturesInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await this.lockAndAssertCourseStatus(tx, teacherId, courseId);
      await this.assertOwnedCourseSection(tx, courseId, sectionId);

      const existing = await tx.lecture.findMany({
        where: { sectionId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, sortOrder: true },
      });

      const { changed, maxSortOrder } = validateReorderPermutation(
        existing,
        input.lectureIds,
        'قائمة المحاضرات المرسلة لا تطابق محاضرات الوحدة الحالية.',
      );

      if (changed) {
        await applyTwoPhaseSortOrder(
          input.lectureIds,
          maxSortOrder,
          async (id, sortOrder, finalPhase) => {
            await tx.lecture.update({
              where: { id },
              data: finalPhase ? { sortOrder, updatedAt: now } : { sortOrder },
            });
          },
        );

        await tx.course.update({
          where: { id: courseId },
          data: { updatedAt: now },
        });
      }

      const sections = await loadOrderedCourseSections(tx, courseId);
      return { sections };
    });
  }
}
