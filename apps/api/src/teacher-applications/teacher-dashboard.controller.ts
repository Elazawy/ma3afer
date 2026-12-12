import { Controller, Get, Res } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentUser as SharedCurrentUser } from '@ma3afer/shared';
import type { Response } from 'express';
import { CurrentUser, RequireApprovedTeacher, Roles } from '../auth/decorators';
import { UserRole } from '../generated/prisma/client';
import { TeacherDashboardResponseDto } from './teacher-application.dto';
import { TeacherDashboardService } from './teacher-dashboard.service';

@ApiTags('teacher-dashboard')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher')
export class TeacherDashboardController {
  constructor(
    private readonly teacherDashboardService: TeacherDashboardService,
  ) {}

  @Get('dashboard')
  @ApiOperation({
    operationId: 'getTeacherDashboard',
    summary:
      'Retrieve the approved Teacher Dashboard summary and granted Subject-Grade Teaching Permissions',
  })
  @ApiOkResponse({ type: TeacherDashboardResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Teacher role and APPROVED Teacher Application status required',
  })
  getTeacherDashboard(
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherDashboardResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    return this.teacherDashboardService.getDashboard(user);
  }
}
