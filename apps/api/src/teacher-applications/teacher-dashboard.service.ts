import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  TEACHER_APPLICATION_ERROR_CODES,
  type CurrentUser,
  type TeacherDashboardResponse,
} from '@ma3afer/shared';
import { TeacherApplicationStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  TEACHING_PERMISSION_INCLUDE,
  toTeachingPermissionItem,
} from './teacher-application.mapper';

@Injectable()
export class TeacherDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Loads the approved Teacher's verified application summary and active `TeachingPermission` grants.
   */
  async getDashboard(user: CurrentUser): Promise<TeacherDashboardResponse> {
    const [application, permissions] = await Promise.all([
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
        orderBy: [
          { grade: { sortOrder: 'asc' } },
          { subject: { sortOrder: 'asc' } },
          { subject: { nameAr: 'asc' } },
        ],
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
