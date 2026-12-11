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
import { CurrentUser, Roles } from '../auth/decorators';
import { UserRole } from '../generated/prisma/client';
import { StudentHomeResponseDto } from './onboarding.dto';
import { OnboardingService } from './onboarding.service';

@ApiTags('student')
@Controller('student')
export class StudentController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Roles(UserRole.STUDENT)
  @Get('home')
  @ApiOperation({
    operationId: 'getStudentHome',
    summary:
      'Return the authenticated, onboarded Student home payload and profile',
  })
  @ApiOkResponse({ type: StudentHomeResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Onboarding incomplete or Student role required',
  })
  getStudentHome(
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StudentHomeResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.onboardingService.getStudentHome(user.id);
  }
}
