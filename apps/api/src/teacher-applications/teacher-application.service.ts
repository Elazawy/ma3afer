import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  TEACHER_APPLICATION_ERROR_CODES,
  getTeacherApplicationMissingFields,
  saveTeacherApplicationDraftInputSchema,
  type MyTeacherApplicationResponse,
  type NationalIdMimeType,
  type TeacherApplication,
  type TeacherApplicationResponse,
  type TeacherApplicationSelectionInput,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import {
  TeacherApplicationStatus,
  type Prisma,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  PRIVATE_EVIDENCE_STORAGE,
  type PrivateEvidenceStorage,
} from '../storage/private-evidence-storage';
import {
  detectMatchingMagicBytes,
  extensionForNationalIdMimeType,
  sanitizeNationalIdFileName,
} from './national-id-file';

const APPLICATION_INCLUDE = {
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

type TeacherApplicationRecord = Prisma.TeacherApplicationGetPayload<{
  include: typeof APPLICATION_INCLUDE;
}>;

type PrismaDbClient = PrismaService | Prisma.TransactionClient;

function selectionPairKey(subjectId: string, gradeId: string): string {
  return `${subjectId}:${gradeId}`;
}

function deduplicateSelections(
  selections: readonly TeacherApplicationSelectionInput[],
): TeacherApplicationSelectionInput[] {
  const seen = new Set<string>();
  const unique: TeacherApplicationSelectionInput[] = [];
  for (const item of selections) {
    const key = selectionPairKey(item.subjectId, item.gradeId);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push({ subjectId: item.subjectId, gradeId: item.gradeId });
    }
  }
  return unique;
}

@Injectable()
export class TeacherApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(PRIVATE_EVIDENCE_STORAGE)
    private readonly storage: PrivateEvidenceStorage,
  ) {}

  private async resolveValidSubjectGradeKeys(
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

  private toTeacherApplication(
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
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private async mapRecord(
    db: PrismaDbClient,
    record: TeacherApplicationRecord,
  ): Promise<TeacherApplication> {
    const validKeys = await this.resolveValidSubjectGradeKeys(
      db,
      record.requestedSelections,
    );
    return this.toTeacherApplication(record, validKeys);
  }

  private assertEditableStatus(status: TeacherApplicationStatus): void {
    if (status !== TeacherApplicationStatus.DRAFT) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_EDITABLE,
        message: 'لا يمكن تعديل الطلب بعد إرساله للمراجعة.',
      });
    }
  }

  private async lockUserForUpdate(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  }

  /**
   * Returns the authenticated Teacher applicant's own application (`null` if none exists yet).
   */
  async getMyApplication(
    userId: string,
  ): Promise<MyTeacherApplicationResponse> {
    const existing = await this.prisma.teacherApplication.findUnique({
      where: { userId },
      include: APPLICATION_INCLUDE,
    });
    if (!existing) {
      return { application: null };
    }
    return {
      application: await this.mapRecord(this.prisma, existing),
    };
  }

  /**
   * Returns a specific Teacher Application strictly scoped to its owner.
   */
  async getOwnedApplicationById(
    userId: string,
    applicationId: string,
  ): Promise<TeacherApplicationResponse> {
    const existing = await this.prisma.teacherApplication.findFirst({
      where: { id: applicationId, userId },
      include: APPLICATION_INCLUDE,
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
        message: 'طلب الانضمام المطلوب غير موجود.',
      });
    }
    return {
      application: await this.mapRecord(this.prisma, existing),
    };
  }

  /**
   * Creates or updates the authenticated applicant's `DRAFT` Teacher Application.
   * Any provided `requestedSelections` are validated against active `SubjectOffering` rows.
   */
  async saveDraft(
    userId: string,
    rawBody: unknown,
  ): Promise<TeacherApplicationResponse> {
    const input = parseWithZod(saveTeacherApplicationDraftInputSchema, rawBody);

    const record = await this.prisma.$transaction(async (tx) => {
      await this.lockUserForUpdate(tx, userId);

      const existing = await tx.teacherApplication.findUnique({
        where: { userId },
      });

      if (existing) {
        this.assertEditableStatus(existing.status);
      }

      const uniqueSelections =
        input.requestedSelections !== undefined
          ? deduplicateSelections(input.requestedSelections)
          : undefined;

      if (uniqueSelections !== undefined && uniqueSelections.length > 0) {
        const validKeys = await this.resolveValidSubjectGradeKeys(
          tx,
          uniqueSelections,
        );
        const invalidPairs = uniqueSelections.filter(
          (pair) =>
            !validKeys.has(selectionPairKey(pair.subjectId, pair.gradeId)),
        );
        if (invalidPairs.length > 0) {
          throw new BadRequestException({
            statusCode: 400,
            error: 'Bad Request',
            code: TEACHER_APPLICATION_ERROR_CODES.INVALID_CATALOG_SELECTION,
            message:
              'بعض اختيارات المواد والصفوف المحددة غير متاحة حالياً في الكتالوج الدراسي.',
          });
        }
      }

      const savedApp = existing
        ? await tx.teacherApplication.update({
            where: { id: existing.id },
            data: {
              ...(input.phone !== undefined ? { phone: input.phone } : {}),
              ...(input.yearsOfExperience !== undefined
                ? { yearsOfExperience: input.yearsOfExperience }
                : {}),
              ...(input.sampleVideoUrl !== undefined
                ? { sampleVideoUrl: input.sampleVideoUrl }
                : {}),
            },
          })
        : await tx.teacherApplication.create({
            data: {
              userId,
              status: TeacherApplicationStatus.DRAFT,
              phone: input.phone ?? null,
              yearsOfExperience: input.yearsOfExperience ?? null,
              sampleVideoUrl: input.sampleVideoUrl ?? null,
            },
          });

      if (uniqueSelections !== undefined) {
        await tx.teacherApplicationSelection.deleteMany({
          where: { applicationId: savedApp.id },
        });
        if (uniqueSelections.length > 0) {
          await tx.teacherApplicationSelection.createMany({
            data: uniqueSelections.map((pair) => ({
              applicationId: savedApp.id,
              subjectId: pair.subjectId,
              gradeId: pair.gradeId,
            })),
          });
        }
      }

      return tx.teacherApplication.findUniqueOrThrow({
        where: { id: savedApp.id },
        include: APPLICATION_INCLUDE,
      });
    });

    return {
      application: await this.mapRecord(this.prisma, record),
    };
  }

  /**
   * Validates and stores a private National ID document (image or PDF <= 5 MiB)
   * outside the database transaction and binds its metadata to the applicant's `DRAFT`.
   */
  async uploadNationalId(
    userId: string,
    params: {
      mimeType: NationalIdMimeType;
      rawFileName?: string;
      body: Buffer;
    },
  ): Promise<TeacherApplicationResponse> {
    const { mimeType } = params;
    if (
      params.body.length === 0 ||
      !detectMatchingMagicBytes(mimeType, params.body)
    ) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        code: TEACHER_APPLICATION_ERROR_CODES.INVALID_DOCUMENT,
        message:
          'الملف المرفوع فارغ أو لا يطابق صيغة الصورة أو ملف PDF المحددة.',
      });
    }

    const preCheck = await this.prisma.teacherApplication.findUnique({
      where: { userId },
      select: { status: true },
    });
    if (preCheck) {
      this.assertEditableStatus(preCheck.status);
    }

    const fileName = sanitizeNationalIdFileName(params.rawFileName, mimeType);
    const ext = extensionForNationalIdMimeType(mimeType);
    const newStorageKey = `teacher-applications/${userId}/${randomUUID()}.${ext}`;
    const uploadedAt = this.clock.now();

    await this.storage.putObject({
      key: newStorageKey,
      body: params.body,
      mimeType,
    });

    let previousStorageKey: string | null = null;
    let record: TeacherApplicationRecord;
    try {
      record = await this.prisma.$transaction(async (tx) => {
        await this.lockUserForUpdate(tx, userId);

        const existing = await tx.teacherApplication.findUnique({
          where: { userId },
        });
        if (existing) {
          this.assertEditableStatus(existing.status);
          previousStorageKey = existing.nationalIdStorageKey;
        }

        const savedApp = existing
          ? await tx.teacherApplication.update({
              where: { id: existing.id },
              data: {
                nationalIdStorageKey: newStorageKey,
                nationalIdFileName: fileName,
                nationalIdMimeType: mimeType,
                nationalIdSizeBytes: params.body.length,
                nationalIdUploadedAt: uploadedAt,
              },
            })
          : await tx.teacherApplication.create({
              data: {
                userId,
                status: TeacherApplicationStatus.DRAFT,
                nationalIdStorageKey: newStorageKey,
                nationalIdFileName: fileName,
                nationalIdMimeType: mimeType,
                nationalIdSizeBytes: params.body.length,
                nationalIdUploadedAt: uploadedAt,
              },
            });

        return tx.teacherApplication.findUniqueOrThrow({
          where: { id: savedApp.id },
          include: APPLICATION_INCLUDE,
        });
      });
    } catch (error) {
      await this.storage.deleteObject(newStorageKey).catch(() => undefined);
      throw error;
    }

    if (previousStorageKey && previousStorageKey !== newStorageKey) {
      await this.storage
        .deleteObject(previousStorageKey)
        .catch(() => undefined);
    }

    return {
      application: await this.mapRecord(this.prisma, record),
    };
  }

  /**
   * Removes the private National ID document from a `DRAFT` application and deletes
   * the underlying object from private storage after transaction commit.
   */
  async removeNationalId(userId: string): Promise<TeacherApplicationResponse> {
    let deletedKey: string | null = null;

    const record = await this.prisma.$transaction(async (tx) => {
      await this.lockUserForUpdate(tx, userId);

      const existing = await tx.teacherApplication.findUnique({
        where: { userId },
      });
      if (!existing) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
          message: 'لا توجد مسودة طلب انضمام معلم حالياً.',
        });
      }

      this.assertEditableStatus(existing.status);

      if (!existing.nationalIdStorageKey) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: TEACHER_APPLICATION_ERROR_CODES.DOCUMENT_NOT_FOUND,
          message: 'لا يوجد مستند بطاقة رقم قومي مرفوع في المسودة.',
        });
      }

      deletedKey = existing.nationalIdStorageKey;

      await tx.teacherApplication.update({
        where: { id: existing.id },
        data: {
          nationalIdStorageKey: null,
          nationalIdFileName: null,
          nationalIdMimeType: null,
          nationalIdSizeBytes: null,
          nationalIdUploadedAt: null,
        },
      });

      return tx.teacherApplication.findUniqueOrThrow({
        where: { id: existing.id },
        include: APPLICATION_INCLUDE,
      });
    });

    if (deletedKey) {
      await this.storage.deleteObject(deletedKey).catch(() => undefined);
    }

    return {
      application: await this.mapRecord(this.prisma, record),
    };
  }

  /**
   * Retrieves the authenticated owner's private National ID document bytes.
   * Rejects any request for another user's application or missing document with 404.
   */
  async getOwnedNationalIdObject(
    userId: string,
    applicationId?: string,
  ): Promise<{
    body: Buffer;
    mimeType: NationalIdMimeType;
    fileName: string;
  }> {
    const application = await this.prisma.teacherApplication.findFirst({
      where: applicationId ? { id: applicationId, userId } : { userId },
      select: {
        id: true,
        nationalIdStorageKey: true,
        nationalIdFileName: true,
        nationalIdMimeType: true,
      },
    });

    if (!application) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
        message: 'طلب الانضمام المطلوب غير موجود.',
      });
    }

    if (
      !application.nationalIdStorageKey ||
      !application.nationalIdFileName ||
      !application.nationalIdMimeType
    ) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.DOCUMENT_NOT_FOUND,
        message: 'لا يوجد مستند رقم قومي مرفق بهذا الطلب.',
      });
    }

    const stored = await this.storage.getObject(
      application.nationalIdStorageKey,
    );
    if (!stored) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: TEACHER_APPLICATION_ERROR_CODES.DOCUMENT_NOT_FOUND,
        message: 'تعذر العثور على مستند الرقم القومي المحفوظ.',
      });
    }

    return {
      body: stored.body,
      mimeType: application.nationalIdMimeType as NationalIdMimeType,
      fileName: application.nationalIdFileName,
    };
  }

  /**
   * Transitions a complete, catalog-valid `DRAFT` Teacher Application to `SUBMITTED`.
   * Repeated submissions when already `SUBMITTED` return the persisted record idempotently.
   */
  async submitApplication(userId: string): Promise<TeacherApplicationResponse> {
    const now = this.clock.now();

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockUserForUpdate(tx, userId);

      const existing = await tx.teacherApplication.findUnique({
        where: { userId },
        include: APPLICATION_INCLUDE,
      });

      if (!existing) {
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_INCOMPLETE,
          message: 'يرجى استكمال جميع بيانات طلب انضمام المعلم قبل الإرسال.',
          missingFields: getTeacherApplicationMissingFields({
            phone: null,
            yearsOfExperience: null,
            sampleVideoUrl: null,
            hasNationalIdDocument: false,
            requestedSelections: [],
          }),
        });
      }

      if (existing.status === TeacherApplicationStatus.SUBMITTED) {
        return existing;
      }

      if (existing.status !== TeacherApplicationStatus.DRAFT) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_EDITABLE,
          message: 'تمت مراجعة هذا الطلب بالفعل ولا يمكن إعادة إرساله.',
        });
      }

      const missingFields = getTeacherApplicationMissingFields({
        phone: existing.phone,
        yearsOfExperience: existing.yearsOfExperience,
        sampleVideoUrl: existing.sampleVideoUrl,
        hasNationalIdDocument: existing.nationalIdStorageKey !== null,
        requestedSelections: existing.requestedSelections,
      });

      if (missingFields.length > 0) {
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_INCOMPLETE,
          message:
            'يرجى استكمال جميع الحقول والمستندات المطلوبة قبل إرسال الطلب.',
          missingFields,
        });
      }

      const validKeys = await this.resolveValidSubjectGradeKeys(
        tx,
        existing.requestedSelections,
      );
      const hasInvalidSelection = existing.requestedSelections.some(
        (selection) =>
          !validKeys.has(
            selectionPairKey(selection.subjectId, selection.gradeId),
          ),
      );
      if (hasInvalidSelection) {
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          code: TEACHER_APPLICATION_ERROR_CODES.INVALID_CATALOG_SELECTION,
          message:
            'بعض المواد والصفوف المختارة لم تعد متاحة في الكتالوج الحالي. يرجى تحديث اختياراتك قبل الإرسال.',
        });
      }

      return tx.teacherApplication.update({
        where: { id: existing.id },
        data: {
          status: TeacherApplicationStatus.SUBMITTED,
          submittedAt: now,
        },
        include: APPLICATION_INCLUDE,
      });
    });

    return {
      application: await this.mapRecord(this.prisma, result),
    };
  }
}
