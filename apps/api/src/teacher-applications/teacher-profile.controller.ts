import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Put,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  teacherIdSchema,
  teacherProfileSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { assertAllowedOrigin } from '../auth/origin-check';
import {
  CurrentUser,
  Public,
  RequireApprovedTeacher,
  Roles,
} from '../auth/decorators';
import { parseWithZod } from '../common/zod-validation';
import {
  PublicTeacherProfileDto,
  TeacherProfileDto,
} from './teacher-profile.dto';
import { TeacherProfileService } from './teacher-profile.service';

@ApiTags('teacher-profile')
@Controller()
export class TeacherProfileController {
  constructor(
    private readonly profiles: TeacherProfileService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Put('teacher/profile')
  @Roles('TEACHER')
  @RequireApprovedTeacher()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'saveTeacherProfile',
    summary: 'Replace the approved Teacher’s own public bio and intro video',
  })
  @ApiBody({ type: TeacherProfileDto })
  @ApiOkResponse({ type: TeacherProfileDto })
  @ApiBadRequestResponse({ description: 'Invalid profile fields' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher and trusted origin required',
  })
  saveProfile(
    @CurrentUser() user: SharedCurrentUser,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<TeacherProfileDto> {
    assertAllowedOrigin(req, this.config);
    return this.profiles.saveProfile(
      user.id,
      parseWithZod(teacherProfileSchema, body),
    );
  }

  @Public()
  @Get('teachers/:teacherId')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getPublicTeacherProfile',
    summary:
      'Read an approved Teacher’s profile, published Courses and Free Previews',
  })
  @ApiParam({ name: 'teacherId', format: 'uuid', type: String })
  @ApiOkResponse({ type: PublicTeacherProfileDto })
  @ApiBadRequestResponse({ description: 'Invalid teacherId' })
  @ApiNotFoundResponse({ description: 'Approved Teacher not found' })
  getPublicProfile(
    @Param('teacherId') teacherId: string,
  ): Promise<PublicTeacherProfileDto> {
    return this.profiles.getPublicProfile(
      parseWithZod(teacherIdSchema, teacherId),
    );
  }
}
