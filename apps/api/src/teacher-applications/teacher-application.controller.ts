import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiPayloadTooLargeResponse,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  MAX_NATIONAL_ID_SIZE_BYTES,
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  catalogEntityIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin, readHeaderString } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import {
  parseNationalIdMimeType,
  readBoundedBinaryBody,
  streamPrivateNationalIdResponse,
} from './national-id-file';
import {
  MyTeacherApplicationResponseDto,
  SaveTeacherApplicationDraftDto,
  TeacherApplicationResponseDto,
} from './teacher-application.dto';
import { TeacherApplicationService } from './teacher-application.service';

@ApiTags('teacher-application')
@Roles(UserRole.TEACHER)
@Controller('teacher')
export class TeacherApplicationController {
  constructor(
    private readonly teacherApplicationService: TeacherApplicationService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get('application')
  @ApiOperation({
    operationId: 'getMyTeacherApplication',
    summary:
      'Retrieve the authenticated Teacher applicant own Teacher Application draft or submission',
  })
  @ApiOkResponse({ type: MyTeacherApplicationResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Onboarding required or Teacher role required',
  })
  getMyApplication(
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MyTeacherApplicationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    return this.teacherApplicationService.getMyApplication(user.id);
  }

  @Put('application')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'saveTeacherApplicationDraft',
    summary:
      'Create or update the authenticated Teacher applicant DRAFT application fields and catalog selections',
  })
  @ApiBody({ type: SaveTeacherApplicationDraftDto })
  @ApiOkResponse({ type: TeacherApplicationResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation error or invalid Subject-Grade catalog selection',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Teacher role required or untrusted origin',
  })
  @ApiConflictResponse({
    description: 'Application is already submitted and cannot be edited',
  })
  saveDraft(
    @CurrentUser() user: SharedCurrentUser,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherApplicationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.teacherApplicationService.saveDraft(user.id, body);
  }

  @Post('application/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'submitTeacherApplication',
    summary:
      'Submit a complete, catalog-valid Teacher Application for Admin review (idempotent once SUBMITTED)',
  })
  @ApiOkResponse({ type: TeacherApplicationResponseDto })
  @ApiBadRequestResponse({
    description:
      'Application is missing required fields/evidence or includes invalid catalog selections',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Teacher role required or untrusted origin',
  })
  @ApiConflictResponse({
    description: 'Application status is already terminal (APPROVED/REJECTED)',
  })
  submitApplication(
    @CurrentUser() user: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherApplicationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.teacherApplicationService.submitApplication(user.id);
  }

  @Post('application/return-to-draft')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'returnTeacherApplicationToDraft',
    summary:
      'Return a REJECTED Teacher Application back to DRAFT so the applicant can revise and resubmit',
  })
  @ApiOkResponse({ type: TeacherApplicationResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Teacher Application not found' })
  @ApiConflictResponse({
    description: 'Application is not in REJECTED status',
  })
  returnToDraft(
    @CurrentUser() user: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherApplicationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.teacherApplicationService.returnToDraft(user.id);
  }

  @Put('application/national-id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'uploadTeacherApplicationNationalId',
    summary:
      'Upload or replace the private National ID document (JPEG, PNG, WEBP, or PDF up to 5 MiB) on a DRAFT application',
  })
  @ApiConsumes(...NATIONAL_ID_ALLOWED_MIME_TYPES)
  @ApiHeader({
    name: 'x-file-name',
    required: false,
    description: 'Optional URL-encoded filename for display metadata',
  })
  @ApiBody({
    schema: {
      type: 'string',
      format: 'binary',
    },
  })
  @ApiOkResponse({ type: TeacherApplicationResponseDto })
  @ApiBadRequestResponse({
    description: 'Unsupported MIME type or invalid/corrupted document bytes',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Teacher role required or untrusted origin',
  })
  @ApiConflictResponse({
    description: 'Application is not in DRAFT state',
  })
  @ApiPayloadTooLargeResponse({
    description: 'National ID document exceeds 5 MiB limit',
  })
  async uploadNationalId(
    @CurrentUser() user: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherApplicationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const mimeType = parseNationalIdMimeType(
      readHeaderString(req, 'content-type'),
    );
    const body = await readBoundedBinaryBody(req, MAX_NATIONAL_ID_SIZE_BYTES);
    return this.teacherApplicationService.uploadNationalId(user.id, {
      mimeType,
      rawFileName: readHeaderString(req, 'x-file-name'),
      body,
    });
  }

  @Delete('application/national-id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'removeTeacherApplicationNationalId',
    summary:
      'Remove the private National ID document from an editable DRAFT application',
  })
  @ApiOkResponse({ type: TeacherApplicationResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Draft application or National ID document not found',
  })
  @ApiConflictResponse({
    description: 'Application is not in DRAFT state',
  })
  removeNationalId(
    @CurrentUser() user: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherApplicationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.teacherApplicationService.removeNationalId(user.id);
  }

  @Get('application/national-id')
  @ApiOperation({
    operationId: 'downloadMyTeacherApplicationNationalId',
    summary:
      'Retrieve the authenticated owner private National ID document bytes',
  })
  @ApiProduces(...NATIONAL_ID_ALLOWED_MIME_TYPES)
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Teacher role required' })
  @ApiNotFoundResponse({
    description: 'Application or National ID document not found',
  })
  async downloadMyNationalId(
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    return this.streamOwnedNationalId(user.id, undefined, res);
  }

  @Get('applications/:applicationId')
  @ApiOperation({
    operationId: 'getTeacherApplicationById',
    summary:
      'Retrieve a specific Teacher Application strictly owned by the authenticated applicant',
  })
  @ApiParam({ name: 'applicationId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherApplicationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid applicationId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Teacher role required' })
  @ApiNotFoundResponse({
    description: 'Teacher Application not found or not owned by caller',
  })
  getApplicationById(
    @Param('applicationId') rawApplicationId: string,
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherApplicationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    const applicationId = parseWithZod(catalogEntityIdSchema, rawApplicationId);
    return this.teacherApplicationService.getOwnedApplicationById(
      user.id,
      applicationId,
    );
  }

  @Get('applications/:applicationId/national-id')
  @ApiOperation({
    operationId: 'downloadTeacherApplicationNationalIdById',
    summary:
      'Retrieve the private National ID document bytes for a Teacher Application owned by the caller',
  })
  @ApiParam({ name: 'applicationId', type: String, format: 'uuid' })
  @ApiProduces(...NATIONAL_ID_ALLOWED_MIME_TYPES)
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
  })
  @ApiBadRequestResponse({ description: 'Invalid applicationId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Teacher role required' })
  @ApiNotFoundResponse({
    description: 'Application or document not found or not owned by caller',
  })
  async downloadNationalIdById(
    @Param('applicationId') rawApplicationId: string,
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const applicationId = parseWithZod(catalogEntityIdSchema, rawApplicationId);
    return this.streamOwnedNationalId(user.id, applicationId, res);
  }

  private async streamOwnedNationalId(
    userId: string,
    applicationId: string | undefined,
    res: Response,
  ): Promise<StreamableFile> {
    const file = await this.teacherApplicationService.getOwnedNationalIdObject(
      userId,
      applicationId,
    );
    return streamPrivateNationalIdResponse(res, file);
  }
}
