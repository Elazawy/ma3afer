import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MAX_STUDENT_REGISTERED_DEVICES,
  ONBOARDING_ERROR_CODES,
  egyptianGovernorateSchema,
  getGovernorateNameAr,
  studentOnboardingInputSchema,
  type StudentHomeResponse,
  type StudentProfile,
  type TeacherOnboardingResponse,
} from '@ma3afer/shared';
import { toCurrentUser } from '../auth/auth.service';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import {
  DeviceStatus,
  UserRole,
  type Grade,
  type Prisma,
  type StudentProfile as PrismaStudentProfile,
  type Track,
} from '../generated/prisma/client';
import { studentPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';

function toStudentProfile(params: {
  profile: PrismaStudentProfile;
  grade: Grade;
  track: Track;
  trackSortOrder: number;
}): StudentProfile {
  const governorate = egyptianGovernorateSchema.parse(
    params.profile.governorate,
  );
  return {
    id: params.profile.id,
    fullNameAr: params.profile.fullNameAr,
    ...studentPhone(params.profile),
    parentPhone: params.profile.parentPhone,
    governorate,
    governorateNameAr: getGovernorateNameAr(governorate),
    grade: {
      id: params.grade.id,
      slug: params.grade.slug,
      nameAr: params.grade.nameAr,
      sortOrder: params.grade.sortOrder,
    },
    track: {
      id: params.track.id,
      slug: params.track.slug,
      nameAr: params.track.nameAr,
      system: params.track.system,
      sortOrder: params.trackSortOrder,
    },
    createdAt: params.profile.createdAt.toISOString(),
    updatedAt: params.profile.updatedAt.toISOString(),
  };
}

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async lockAndVerifyOnboardingEligibility(
    tx: Prisma.TransactionClient,
    userId: string,
    adminErrorMessage: string,
  ) {
    await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;

    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      include: { studentProfile: true },
    });

    if (user.role === UserRole.ADMIN) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: ONBOARDING_ERROR_CODES.ADMIN_ONBOARDING_NOT_APPLICABLE,
        message: adminErrorMessage,
      });
    }

    if (user.onboardingCompletedAt !== null || user.studentProfile !== null) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: ONBOARDING_ERROR_CODES.ONBOARDING_ALREADY_COMPLETED,
        message: 'تم استكمال بيانات الحساب مسبقاً.',
      });
    }

    return user;
  }

  /**
   * Validates and persists a Student's onboarding profile (`phoneVerified = false`),
   * marks onboarding complete, and returns the unlocked Student home state.
   */
  async completeStudentOnboarding(
    userId: string,
    rawBody: unknown,
  ): Promise<StudentHomeResponse> {
    const input = parseWithZod(studentOnboardingInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockAndVerifyOnboardingEligibility(
        tx,
        userId,
        'حساب المسؤول لا يتطلب استكمال بيانات الطالب.',
      );

      const gradeTrack = await tx.gradeTrack.findUnique({
        where: {
          gradeId_trackId: {
            gradeId: input.gradeId,
            trackId: input.trackId,
          },
        },
        include: {
          grade: true,
          track: true,
        },
      });

      if (!gradeTrack) {
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          code: ONBOARDING_ERROR_CODES.INVALID_GRADE_TRACK,
          message: 'الشعبة أو المسار المختار غير متاح للصف الدراسي المحدد.',
        });
      }

      const profile = await tx.studentProfile.create({
        data: {
          userId: user.id,
          fullNameAr: input.fullNameAr,
          phone: input.phone,
          phoneVerified: false,
          verifiedPhone: null,
          parentPhone: input.parentPhone,
          gradeId: input.gradeId,
          trackId: input.trackId,
          governorate: input.governorate,
        },
      });

      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          role: UserRole.STUDENT,
          displayName: input.fullNameAr,
          onboardingCompletedAt: now,
        },
      });

      const registeredDevicesCount = await tx.device.count({
        where: { userId: user.id, status: DeviceStatus.ACTIVE },
      });

      return {
        user: toCurrentUser(updatedUser),
        profile: toStudentProfile({
          profile,
          grade: gradeTrack.grade,
          track: gradeTrack.track,
          trackSortOrder: gradeTrack.sortOrder,
        }),
        registeredDevicesCount,
        maxRegisteredDevices: MAX_STUDENT_REGISTERED_DEVICES,
      };
    });
  }

  /**
   * Records prospective Teacher intent (`role = TEACHER`) and marks onboarding complete
   * so the user is routed to the Arabic Teacher Application entry screen (`/teacher/apply`).
   */
  async selectTeacherOnboarding(
    userId: string,
  ): Promise<TeacherOnboardingResponse> {
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockAndVerifyOnboardingEligibility(
        tx,
        userId,
        'حساب المسؤول لا يتطلب التقديم كمعلم.',
      );

      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          role: UserRole.TEACHER,
          onboardingCompletedAt: now,
        },
      });

      return {
        user: toCurrentUser(updatedUser),
        nextRoute: '/teacher/apply',
      };
    });
  }

  /**
   * Returns the authenticated Student's profile and active Registered Device count.
   */
  async getStudentHome(userId: string): Promise<StudentHomeResponse> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        studentProfile: {
          include: {
            grade: true,
            track: true,
            gradeTrack: true,
          },
        },
      },
    });

    if (!user.studentProfile) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
        message: 'لم يتم العثور على ملف الطالب.',
      });
    }

    const registeredDevicesCount = await this.prisma.device.count({
      where: { userId: user.id, status: DeviceStatus.ACTIVE },
    });

    return {
      user: toCurrentUser(user),
      profile: toStudentProfile({
        profile: user.studentProfile,
        grade: user.studentProfile.grade,
        track: user.studentProfile.track,
        trackSortOrder: user.studentProfile.gradeTrack.sortOrder,
      }),
      registeredDevicesCount,
      maxRegisteredDevices: MAX_STUDENT_REGISTERED_DEVICES,
    };
  }
}
