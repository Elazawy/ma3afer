import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  asPiasters,
  PLATFORM_SETTING_DEFAULT_ID,
  REFUND_ERROR_CODES,
  REFUND_WINDOW_DAYS,
  type RefundEligibilityResponse,
  type RefundPolicySettings,
  type UpdateRefundPolicyInput,
} from '@ma3afer/shared';
import { z } from 'zod';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { VideoStatus, type Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { purchaseEntries } from './purchase-entries';
import { LedgerService } from './ledger.service';
import { validEntitlement } from './entitlements';
import {
  computeWatchCoverage,
  evaluatePurchaseRefundEligibility,
  hasWatchedSegments,
  type VideoCoverageInput,
} from './refund-eligibility';

const uuidSchema = z.uuid();

const policySelect = {
  earningHoldDays: true,
  refundWatchThresholdPercent: true,
} as const;

const CONTENT_CODE_NOT_REFUNDABLE_MESSAGE_AR =
  'أكواد المحتوى غير مؤهلة للاسترداد؛ الاسترداد متاح فقط لعمليات الشراء من المحفظة.';
const PURCHASE_NOT_FOUND_MESSAGE_AR =
  'لم يتم العثور على عملية شراء بهذا الإيصال.';

function throwContentCodeNotRefundable(): never {
  throw new ConflictException({
    statusCode: 409,
    error: 'Conflict',
    code: REFUND_ERROR_CODES.CONTENT_CODE_NOT_REFUNDABLE,
    message: CONTENT_CODE_NOT_REFUNDABLE_MESSAGE_AR,
  });
}

function throwPurchaseNotFound(): never {
  throw new NotFoundException({
    statusCode: 404,
    error: 'Not Found',
    code: REFUND_ERROR_CODES.PURCHASE_NOT_FOUND,
    message: PURCHASE_NOT_FOUND_MESSAGE_AR,
  });
}

interface TargetScope {
  readonly type: 'LECTURE' | 'PACKAGE';
  readonly id: string;
  readonly title: string;
  readonly courseId: string;
  readonly courseTitle: string;
  readonly lectureIds: string[];
  readonly videos: VideoCoverageInput[];
}

function collectInScopeVideos(
  items: readonly {
    video: {
      id: string;
      status: VideoStatus;
      durationSeconds: number | null;
      progress: readonly { segments: Prisma.JsonValue }[];
    } | null;
  }[],
  seen: Set<string>,
  target: VideoCoverageInput[],
): void {
  for (const item of items) {
    const video = item.video;
    if (!video || seen.has(video.id)) continue;
    const segments = video.progress[0]?.segments ?? [];
    if (video.status === VideoStatus.READY || hasWatchedSegments(segments)) {
      seen.add(video.id);
      target.push({
        durationSeconds: video.durationSeconds,
        segments,
      });
    }
  }
}

@Injectable()
export class AdminRefundsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  getPolicy(): Promise<RefundPolicySettings> {
    return this.prisma.platformSetting.findUniqueOrThrow({
      where: { id: PLATFORM_SETTING_DEFAULT_ID },
      select: policySelect,
    });
  }

  updatePolicy(input: UpdateRefundPolicyInput): Promise<RefundPolicySettings> {
    return this.prisma.platformSetting.update({
      where: { id: PLATFORM_SETTING_DEFAULT_ID },
      data: {
        earningHoldDays: input.earningHoldDays,
        refundWatchThresholdPercent: input.refundWatchThresholdPercent,
      },
      select: policySelect,
    });
  }

  checkEligibility(rawReceipt: string): Promise<RefundEligibilityResponse> {
    const receipt = rawReceipt.trim();
    return this.prisma.$transaction(
      async (tx) => {
        const { review } = await this.review(tx, receipt);
        return review;
      },
      {
        isolationLevel: 'RepeatableRead',
      },
    );
  }

  confirmRefund(
    adminId: string,
    purchaseId: string,
  ): Promise<RefundEligibilityResponse> {
    return this.prisma.$transaction(
      async (tx) => {
        // Serialize with settlement and other Refunds. Playback updates lock
        // the Student row even when no VideoProgress exists yet.
        const [locked] = await tx.$queryRaw<{ id: string }[]>`
          SELECT p.id FROM purchases p
          JOIN entitlements access ON access.id = p.entitlement_id
          JOIN users student ON student.id = access.student_id
          WHERE p.id = ${purchaseId}::uuid
          FOR UPDATE OF p, access, student
        `;
        if (!locked) throwPurchaseNotFound();

        const [admin] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM users WHERE id = ${adminId}::uuid AND role = 'ADMIN' FOR SHARE
        `;
        if (!admin) throw new ForbiddenException();
        await tx.$executeRaw`
          SELECT id FROM platform_settings WHERE id = ${PLATFORM_SETTING_DEFAULT_ID} FOR SHARE
        `;

        // Use a fresh snapshot after any lock wait.
        const { review, sale } = await this.review(tx, locked.id);
        const { purchase, student } = review;
        if (purchase.id !== locked.id) throwPurchaseNotFound();
        if (!review.eligible) {
          throw new ConflictException({
            code: review.reasonCode,
            message: 'عملية الشراء غير مؤهلة للاسترداد.',
          });
        }

        const reversal = await this.ledger.reversePurchaseInTransaction(
          tx,
          student.id,
          sale,
        );
        await tx.purchase.update({
          where: { id: purchase.id },
          data: { status: 'REFUNDED' },
        });
        await tx.entitlement.update({
          where: { id: purchase.entitlementId },
          data: { revokedAt: reversal.postedAt },
        });
        await tx.refund.create({
          data: {
            purchaseId: purchase.id,
            transactionId: reversal.id,
            adminId,
          },
        });
        // Posting can block on another writer until the window closes.
        if (
          this.clock.now().getTime() >= Date.parse(purchase.refundWindowEndsAt)
        ) {
          throw new ConflictException({
            code: 'REFUND_WINDOW_EXPIRED',
            message: 'انتهت مهلة الاسترداد.',
          });
        }
        return {
          ...review,
          purchase: { ...purchase, status: 'REFUNDED' as const },
          eligible: false,
          reasonCode: 'ALREADY_REFUNDED' as const,
          ineligibilityReasons: ['ALREADY_REFUNDED' as const],
          refund: {
            transactionId: reversal.id,
            adminId,
            refundedAt: reversal.postedAt.toISOString(),
          },
        };
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  private async review(tx: Prisma.TransactionClient, receipt: string) {
    const purchase = await this.resolvePurchaseByReceipt(tx, receipt);
    const policy = await tx.platformSetting.findUniqueOrThrow({
      where: { id: PLATFORM_SETTING_DEFAULT_ID },
      select: policySelect,
    });

    const now = this.clock.now();
    const studentId = purchase.entitlement.studentId;
    const expected = purchaseEntries(studentId, purchase.teacher.id, purchase);
    const sale = purchase.transaction.entries;
    if (
      sale.length !== expected.length ||
      !expected.every((entry) =>
        sale.some(
          ({ account, amountPiasters }) =>
            account.kind === entry.kind &&
            account.userId === ('userId' in entry ? entry.userId : null) &&
            amountPiasters === entry.amountPiasters,
        ),
      )
    ) {
      throw new ConflictException({
        code: REFUND_ERROR_CODES.SALE_MISMATCH,
        message: 'بيانات الشراء لا تطابق قيود المحفظة. راجع إيصال الشراء.',
      });
    }
    const targetScope = await this.resolveTargetScope(
      tx,
      studentId,
      purchase.entitlement.lectureId,
      purchase.entitlement.packageId,
      purchase.transaction.descriptionAr,
    );

    const overlappingLectureCount = await this.countOverlappingLectures(
      tx,
      studentId,
      purchase.entitlementId,
      targetScope.lectureIds,
      now,
    );

    const coverage = computeWatchCoverage(targetScope.videos);
    const decision = evaluatePurchaseRefundEligibility({
      purchaseStatus: purchase.status,
      hasContentCode: purchase.entitlement.contentCode !== null,
      earningSettled: purchase.settlementTransactionId !== null,
      purchasedAt: purchase.transaction.postedAt,
      now,
      refundWatchThresholdPercent: policy.refundWatchThresholdPercent,
      watchCoverage: coverage,
    });

    const review: RefundEligibilityResponse = {
      eligible: decision.eligible,
      reasonCode: decision.reasonCode,
      ineligibilityReasons: decision.ineligibilityReasons,
      evaluatedAt: now.toISOString(),
      ...(purchase.refund && {
        refund: {
          transactionId: purchase.refund.transactionId,
          adminId: purchase.refund.adminId,
          refundedAt: purchase.refund.transaction.postedAt.toISOString(),
        },
      }),
      purchase: {
        id: purchase.id,
        receiptTransactionId: purchase.transactionId,
        entitlementId: purchase.entitlementId,
        status: purchase.status,
        pricePiasters: asPiasters(purchase.pricePiasters),
        commissionRateBps: purchase.commissionRateBps,
        commissionPiasters: purchase.commissionPiasters,
        earningPiasters: purchase.earningPiasters,
        purchasedAt: purchase.transaction.postedAt.toISOString(),
        refundWindowEndsAt: decision.refundWindowEndsAt.toISOString(),
        withinRefundWindow: decision.withinRefundWindow,
        earningSettled: purchase.settlementTransactionId !== null,
        settledAt:
          purchase.settlementTransaction?.postedAt.toISOString() ?? null,
      },
      student: {
        id: purchase.entitlement.student.userId,
        fullNameAr: purchase.entitlement.student.fullNameAr,
        email: purchase.entitlement.student.user.email,
        verifiedPhone: purchase.entitlement.student.verifiedPhone,
      },
      teacher: {
        id: purchase.teacher.id,
        displayName: purchase.teacher.displayName,
        email: purchase.teacher.email,
      },
      target: {
        type: targetScope.type,
        id: targetScope.id,
        title: targetScope.title,
        recordedTitle: purchase.transaction.descriptionAr,
        courseId: targetScope.courseId,
        courseTitle: targetScope.courseTitle,
        lectureCount: targetScope.lectureIds.length,
      },
      policy: {
        earningHoldDays: policy.earningHoldDays,
        refundWindowDays: REFUND_WINDOW_DAYS,
        refundWatchThresholdPercent: policy.refundWatchThresholdPercent,
      },
      watchCoverage: {
        ...coverage,
        hasOverlappingAccess: overlappingLectureCount > 0,
        overlappingLectureCount,
      },
    };
    return { review, sale: purchase.transaction };
  }

  private async resolvePurchaseByReceipt(
    tx: Prisma.TransactionClient,
    receipt: string,
  ) {
    const parsedUuid = uuidSchema.safeParse(receipt);
    if (parsedUuid.success) {
      const id = parsedUuid.data.toLowerCase();
      const purchase = await tx.purchase.findFirst({
        where: { OR: [{ transactionId: id }, { id }] },
        select: {
          id: true,
          status: true,
          entitlementId: true,
          transactionId: true,
          pricePiasters: true,
          commissionRateBps: true,
          commissionPiasters: true,
          earningPiasters: true,
          settlementTransactionId: true,
          refund: {
            select: {
              adminId: true,
              transactionId: true,
              transaction: { select: { postedAt: true } },
            },
          },
          transaction: {
            select: {
              postedAt: true,
              descriptionAr: true,
              entries: {
                select: {
                  accountId: true,
                  amountPiasters: true,
                  account: { select: { kind: true, userId: true } },
                },
              },
            },
          },
          settlementTransaction: {
            select: { postedAt: true },
          },
          teacher: {
            select: { id: true, displayName: true, email: true },
          },
          entitlement: {
            select: {
              studentId: true,
              lectureId: true,
              packageId: true,
              contentCode: true,
              student: {
                select: {
                  userId: true,
                  fullNameAr: true,
                  verifiedPhone: true,
                  user: { select: { email: true } },
                },
              },
            },
          },
        },
      });
      if (purchase) {
        return purchase;
      }

      const [contentCodeEntitlement, contentCodeBatch] = await Promise.all([
        tx.entitlement.findFirst({
          where: { id, contentCode: { not: null } },
          select: { id: true },
        }),
        tx.contentCodeBatch.findFirst({
          where: { transactionId: id },
          select: { id: true },
        }),
      ]);
      if (contentCodeEntitlement || contentCodeBatch) {
        throwContentCodeNotRefundable();
      }

      throwPurchaseNotFound();
    }

    const code = receipt.toUpperCase();
    const contentCode = await tx.contentCode.findUnique({
      where: { code },
      select: { code: true },
    });
    if (contentCode) {
      throwContentCodeNotRefundable();
    }

    throwPurchaseNotFound();
  }

  private async resolveTargetScope(
    tx: Prisma.TransactionClient,
    studentId: string,
    lectureId: string | null,
    packageId: string | null,
    recordedTitle: string,
  ): Promise<TargetScope> {
    const videoItemSelect = {
      video: {
        select: {
          id: true,
          status: true,
          durationSeconds: true,
          progress: {
            where: { studentId },
            select: { segments: true },
          },
        },
      },
    } as const;

    if (lectureId) {
      const lecture = await tx.lecture.findUniqueOrThrow({
        where: { id: lectureId },
        select: {
          id: true,
          title: true,
          section: {
            select: {
              course: { select: { id: true, title: true } },
            },
          },
          items: {
            where: { type: 'VIDEO' },
            select: videoItemSelect,
          },
        },
      });
      const videos: VideoCoverageInput[] = [];
      collectInScopeVideos(lecture.items, new Set<string>(), videos);
      return {
        type: 'LECTURE',
        id: lecture.id,
        title: lecture.title || recordedTitle,
        courseId: lecture.section.course.id,
        courseTitle: lecture.section.course.title,
        lectureIds: [lecture.id],
        videos,
      };
    }

    const pkg = await tx.package.findUniqueOrThrow({
      where: { id: packageId! },
      select: {
        id: true,
        name: true,
        course: { select: { id: true, title: true } },
        lectures: {
          select: {
            lecture: {
              select: {
                id: true,
                isPublished: true,
                isFree: true,
                items: {
                  where: { type: 'VIDEO' },
                  select: videoItemSelect,
                },
              },
            },
          },
        },
      },
    });

    const lectureIds: string[] = [];
    const videos: VideoCoverageInput[] = [];
    const seenVideoIds = new Set<string>();

    for (const { lecture } of pkg.lectures) {
      const hasStudentProgress = lecture.items.some((item) =>
        hasWatchedSegments(item.video?.progress[0]?.segments),
      );
      if (!lecture.isFree && (lecture.isPublished || hasStudentProgress)) {
        lectureIds.push(lecture.id);
        collectInScopeVideos(lecture.items, seenVideoIds, videos);
      }
    }

    return {
      type: 'PACKAGE',
      id: pkg.id,
      title: pkg.name || recordedTitle,
      courseId: pkg.course.id,
      courseTitle: pkg.course.title,
      lectureIds,
      videos,
    };
  }

  private async countOverlappingLectures(
    tx: Prisma.TransactionClient,
    studentId: string,
    purchaseEntitlementId: string,
    lectureIds: readonly string[],
    now: Date,
  ): Promise<number> {
    if (lectureIds.length === 0) {
      return 0;
    }
    const otherActiveEntitlement = {
      ...validEntitlement(studentId, now),
      id: { not: purchaseEntitlementId },
    };
    return tx.lecture.count({
      where: {
        id: { in: [...lectureIds] },
        OR: [
          { entitlements: { some: otherActiveEntitlement } },
          {
            packages: {
              some: {
                package: {
                  entitlements: { some: otherActiveEntitlement },
                },
              },
            },
          },
        ],
      },
    });
  }
}
