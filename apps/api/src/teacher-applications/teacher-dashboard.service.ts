import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  TEACHER_APPLICATION_ERROR_CODES,
  type CurrentUser,
  type TeacherDashboardResponse,
} from '@ma3afer/shared';
import { TeacherApplicationStatus } from '../generated/prisma/client';
import { teacherEarnings } from '../ledger/teacher-earnings';
import { PrismaService } from '../prisma/prisma.service';
import {
  TEACHER_PROFILE_SELECT,
  EMPTY_TEACHER_PROFILE,
  TEACHING_PERMISSION_INCLUDE,
  TEACHING_PERMISSION_ORDER_BY,
  toTeachingPermissionItem,
} from './teacher-application.mapper';

@Injectable()
export class TeacherDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Loads the approved Teacher's profile, permissions, Wallet sales and Earnings.
   */
  async getDashboard(user: CurrentUser): Promise<TeacherDashboardResponse> {
    const [application, permissions, profile] = await Promise.all([
      this.prisma.teacherApplication.findUnique({
        where: { userId: user.id },
        select: {
          id: true,
          status: true,
          phone: true,
          phoneVerified: true,
          phoneVerifiedAt: true,
          yearsOfExperience: true,
          reviewedAt: true,
        },
      }),
      this.prisma.teachingPermission.findMany({
        where: { teacherId: user.id },
        include: TEACHING_PERMISSION_INCLUDE,
        orderBy: TEACHING_PERMISSION_ORDER_BY,
      }),
      this.prisma.teacherProfile.findUnique({
        where: { userId: user.id },
        select: TEACHER_PROFILE_SELECT,
      }),
    ]);

    if (
      !application ||
      application.status !== TeacherApplicationStatus.APPROVED
    ) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
        message:
          'يتطلب الوصول إلى لوحة تحكم المعلم موافقة الإدارة على طلب الانضمام أولاً.',
      });
    }

    return {
      user,
      earnings: await teacherEarnings(this.prisma, user.id),
      profile: profile ?? EMPTY_TEACHER_PROFILE,
      application: {
        id: application.id,
        status: 'APPROVED',
        phone: application.phone,
        phoneVerified: application.phoneVerified,
        phoneVerifiedAt: application.phoneVerifiedAt
          ? application.phoneVerifiedAt.toISOString()
          : null,
        yearsOfExperience: application.yearsOfExperience,
        approvedAt: application.reviewedAt
          ? application.reviewedAt.toISOString()
          : null,
      },
      permissions: permissions.map(toTeachingPermissionItem),
    };
  }
}
