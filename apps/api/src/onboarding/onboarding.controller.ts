import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentUser as SharedCurrentUser } from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { AllowIncompleteOnboarding, CurrentUser } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import {
  CompleteStudentOnboardingDto,
  StudentHomeResponseDto,
  TeacherOnboardingResponseDto,
} from './onboarding.dto';
import { OnboardingService } from './onboarding.service';

@ApiTags('onboarding')
@Controller('onboarding')
export class OnboardingController {
  constructor(
    private readonly onboardingService: OnboardingService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @AllowIncompleteOnboarding()
  @Post('student')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'completeStudentOnboarding',
    summary:
      'Submit mandatory Student onboarding details and unlock Student home',
  })
  @ApiBody({ type: CompleteStudentOnboardingDto })
  @ApiCreatedResponse({ type: StudentHomeResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid Egyptian phone number, Arabic name, or Grade/Track',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin onboarding not applicable or untrusted origin',
  })
  @ApiConflictResponse({ description: 'Onboarding already completed' })
  completeStudentOnboarding(
    @CurrentUser() user: SharedCurrentUser,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StudentHomeResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    return this.onboardingService.completeStudentOnboarding(user.id, body);
  }

  @AllowIncompleteOnboarding()
  @Post('teacher')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'selectTeacherOnboarding',
    summary:
      'Record Teacher role intent and route user to the Teacher Application entry shell',
  })
  @ApiOkResponse({ type: TeacherOnboardingResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin onboarding not applicable or untrusted origin',
  })
  @ApiConflictResponse({ description: 'Onboarding already completed' })
  selectTeacherOnboarding(
    @CurrentUser() user: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherOnboardingResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    return this.onboardingService.selectTeacherOnboarding(user.id);
  }
}
