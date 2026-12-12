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
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import { TeacherApplicationStatus } from '../generated/prisma/client';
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
import {
  APPLICATION_INCLUDE,
  deduplicateSelections,
  lockUserForUpdate,
  resolveValidSubjectGradeKeys,
  selectionPairKey,
  toTeacherApplication,
  type PrismaDbClient,
  type TeacherApplicationRecord,
} from './teacher-application.mapper';

@Injectable()
export class TeacherApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(PRIVATE_EVIDENCE_STORAGE)
    private readonly storage: PrivateEvidenceStorage,
  ) {}

  private async mapRecord(
    db: PrismaDbClient,
    record: TeacherApplicationRecord,
  ): Promise<TeacherApplication> {
    const validKeys = await resolveValidSubjectGradeKeys(
      db,
      record.requestedSelections,
    );
    return toTeacherApplication(record, validKeys);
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
      await lockUserForUpdate(tx, userId);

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
        const validKeys = await resolveValidSubjectGradeKeys(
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
        await lockUserForUpdate(tx, userId);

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
      await lockUserForUpdate(tx, userId);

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
      await lockUserForUpdate(tx, userId);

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

      const validKeys = await resolveValidSubjectGradeKeys(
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
          phoneVerified: false,
          phoneVerifiedAt: null,
          reviewedAt: null,
          reviewedById: null,
          rejectionReason: null,
        },
        include: APPLICATION_INCLUDE,
      });
    });

    return {
      application: await this.mapRecord(this.prisma, result),
    };
  }

  /**
   * Returns a `REJECTED` Teacher Application back to `DRAFT` so the applicant
   * can revise their fields/evidence and resubmit while preserving rejection feedback.
   */
  async returnToDraft(userId: string): Promise<TeacherApplicationResponse> {
    const result = await this.prisma.$transaction(async (tx) => {
      await lockUserForUpdate(tx, userId);

      const existing = await tx.teacherApplication.findUnique({
        where: { userId },
      });
      if (!existing) {
        throw new NotFoundException({
          statusCode: 404,
          error: 'Not Found',
          code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
          message: 'لا يوجد طلب انضمام معلم مسجل حالياً.',
        });
      }

      if (existing.status !== TeacherApplicationStatus.REJECTED) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_REJECTED,
          message: 'يمكن إرجاع الطلب للمسودة للتعديل فقط بعد رفضه من الإدارة.',
        });
      }

      return tx.teacherApplication.update({
        where: { id: existing.id },
        data: {
          status: TeacherApplicationStatus.DRAFT,
          submittedAt: null,
          phoneVerified: false,
          phoneVerifiedAt: null,
        },
        include: APPLICATION_INCLUDE,
      });
    });

    return {
      application: await this.mapRecord(this.prisma, result),
    };
  }
}
