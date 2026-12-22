import {
  Body,
  Header,
  Controller,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  catalogEntityIdSchema,
  courseIdSchema,
  lectureIdSchema,
  sectionIdSchema,
  setAccessExpirySchema,
  setViewLimitSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, RequireApprovedTeacher, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import {
  CourseLectureMutationResponseDto,
  CourseOutlineResponseDto,
  CoursePackageDto,
  SaveCoursePackageDto,
  CourseSectionMutationResponseDto,
  CreateCourseSectionDto,
  CreateSectionLectureDto,
  ReorderCourseSectionsDto,
  ReorderSectionLecturesDto,
  UpdateCourseSectionDto,
  UpdateSectionLectureDto,
} from './course-outline.dto';
import { ContentLimitsDto } from './courses.dto';
import { TeacherCourseOutlineService } from './teacher-course-outline.service';

class AccessTermsErrorDto {
  @ApiProperty({ type: 'integer', example: 400 })
  statusCode!: number;

  @ApiProperty()
  message!: string;

  @ApiPropertyOptional({ type: ContentLimitsDto })
  contentLimits?: ContentLimitsDto;
}

class ViewLimitDto {
  @ApiProperty({ type: 'integer', minimum: 1 })
  viewLimit!: number;
}

class SetViewLimitDto extends ViewLimitDto {
  @ApiProperty({ enum: ['LECTURE', 'PACKAGE'] })
  targetType!: 'LECTURE' | 'PACKAGE';

  @ApiProperty({ format: 'uuid' })
  targetId!: string;
}

class SetAccessExpiryDto {
  @ApiProperty({ enum: ['LECTURE', 'PACKAGE'] })
  targetType!: 'LECTURE' | 'PACKAGE';
  @ApiProperty({ format: 'uuid' })
  targetId!: string;
  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'Last day in Cairo, null restores the Academic Year default',
  })
  accessEndsOn!: string | null;
}

class AccessExpiryDto {
  @ApiProperty({ type: 'integer' })
  accessEndOffsetDays!: number;
}

@ApiTags('teacher-courses')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher/courses')
export class TeacherCourseOutlineController {
  constructor(
    private readonly outlineService: TeacherCourseOutlineService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Put(':courseId/view-limit')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'setViewLimit',
    summary: 'Set the maximum views per Video for a paid Lecture or Package',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: SetViewLimitDto })
  @ApiOkResponse({ type: ViewLimitDto })
  @ApiBadRequestResponse({
    type: AccessTermsErrorDto,
    description: 'Invalid target or view limit outside Admin bounds',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher and trusted origin required',
  })
  @ApiNotFoundResponse({ description: 'Owned Course or paid target not found' })
  @ApiConflictResponse({ description: 'Course is not editable' })
  setViewLimit(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') courseId: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.outlineService.setViewLimit(
      user.id,
      parseWithZod(courseIdSchema, courseId),
      parseWithZod(setViewLimitSchema, body),
    );
  }

  @Put(':courseId/access-expiry')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'setAccessExpiry',
    summary: 'Set expiry for future Lecture or Package Entitlements',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: SetAccessExpiryDto })
  @ApiOkResponse({ type: AccessExpiryDto })
  @ApiBadRequestResponse({
    type: AccessTermsErrorDto,
    description: 'Invalid target or expiry outside Admin bounds',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher and trusted origin required',
  })
  @ApiNotFoundResponse({ description: 'Owned Course or paid target not found' })
  @ApiConflictResponse({ description: 'Course is not editable' })
  setAccessExpiry(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') courseId: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.outlineService.setAccessExpiry(
      user.id,
      parseWithZod(courseIdSchema, courseId),
      parseWithZod(setAccessExpirySchema, body),
    );
  }

  @Post(':courseId/packages')
  @ApiOperation({
    operationId: 'createCoursePackage',
    summary: 'Create a Package in an owned draft or published Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: SaveCoursePackageDto })
  @ApiCreatedResponse({ type: CoursePackageDto })
  @ApiBadRequestResponse({
    description: 'Invalid Package, price or Lecture selection',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({ description: 'Course is not editable' })
  createCoursePackage(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoursePackageDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.outlineService.savePackage(
      user.id,
      parseWithZod(courseIdSchema, rawCourseId),
      body,
    );
  }

  @Put(':courseId/packages/:packageId')
  @ApiOperation({
    operationId: 'updateCoursePackage',
    summary: 'Replace a Package in an owned draft or published Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'packageId', type: String, format: 'uuid' })
  @ApiBody({ type: SaveCoursePackageDto })
  @ApiOkResponse({ type: CoursePackageDto })
  @ApiBadRequestResponse({
    description: 'Invalid Package, price or Lecture selection',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course or Package not found' })
  @ApiConflictResponse({
    description:
      'Course is not editable or a Package Entitlement prevents removing Lectures',
  })
  updateCoursePackage(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('packageId') rawPackageId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoursePackageDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.outlineService.savePackage(
      user.id,
      parseWithZod(courseIdSchema, rawCourseId),
      body,
      parseWithZod(catalogEntityIdSchema, rawPackageId),
    );
  }

  @Post(':courseId/sections')
  @ApiOperation({
    operationId: 'createCourseSection',
    summary: 'Add an ordered Section to an owned DRAFT or PUBLISHED Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: CreateCourseSectionDto })
  @ApiCreatedResponse({ type: CourseSectionMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId or Section payload' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({
    description: 'Course is not in DRAFT or PUBLISHED status',
  })
  createCourseSection(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CourseSectionMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.outlineService.createSection(user.id, courseId, body);
  }

  @Put(':courseId/sections/reorder')
  @ApiOperation({
    operationId: 'reorderCourseSections',
    summary: 'Reorder all Sections inside an owned DRAFT Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: ReorderCourseSectionsDto })
  @ApiOkResponse({ type: CourseOutlineResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid courseId or mismatched Section IDs',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  reorderCourseSections(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CourseOutlineResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.outlineService.reorderSections(user.id, courseId, body);
  }

  @Patch(':courseId/sections/:sectionId')
  @ApiOperation({
    operationId: 'updateCourseSection',
    summary: 'Edit a Section within an owned DRAFT Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateCourseSectionDto })
  @ApiOkResponse({ type: CourseSectionMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid IDs or Section payload' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course or Section not found' })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  updateCourseSection(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CourseSectionMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    const sectionId = parseWithZod(sectionIdSchema, rawSectionId);
    return this.outlineService.updateSection(
      user.id,
      courseId,
      sectionId,
      body,
    );
  }

  @Post(':courseId/sections/:sectionId/lectures')
  @ApiOperation({
    operationId: 'createSectionLecture',
    summary:
      'Add an ordered Lecture (Free Preview or paid in piasters) to a Section of an owned DRAFT or PUBLISHED Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiBody({ type: CreateSectionLectureDto })
  @ApiCreatedResponse({ type: CourseLectureMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs, Lecture payload, or price below minimum',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course or Section not found' })
  @ApiConflictResponse({
    description: 'Course is not in DRAFT or PUBLISHED status',
  })
  createSectionLecture(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CourseLectureMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    const sectionId = parseWithZod(sectionIdSchema, rawSectionId);
    return this.outlineService.createLecture(
      user.id,
      courseId,
      sectionId,
      body,
    );
  }

  @Put(':courseId/sections/:sectionId/lectures/reorder')
  @ApiOperation({
    operationId: 'reorderSectionLectures',
    summary: 'Reorder all Lectures inside a Section of an owned DRAFT Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiBody({ type: ReorderSectionLecturesDto })
  @ApiOkResponse({ type: CourseOutlineResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs or mismatched Lecture IDs',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course or Section not found' })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  reorderSectionLectures(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CourseOutlineResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    const sectionId = parseWithZod(sectionIdSchema, rawSectionId);
    return this.outlineService.reorderLectures(
      user.id,
      courseId,
      sectionId,
      body,
    );
  }

  @Patch(':courseId/sections/:sectionId/lectures/:lectureId')
  @ApiOperation({
    operationId: 'updateSectionLecture',
    summary:
      'Edit a Lecture title, Free Preview flag, or paid piaster price within an owned DRAFT Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateSectionLectureDto })
  @ApiOkResponse({ type: CourseLectureMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs, Lecture payload, or price below minimum',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, or Lecture not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  updateSectionLecture(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CourseLectureMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    const sectionId = parseWithZod(sectionIdSchema, rawSectionId);
    const lectureId = parseWithZod(lectureIdSchema, rawLectureId);
    return this.outlineService.updateLecture(
      user.id,
      courseId,
      sectionId,
      lectureId,
      body,
    );
  }
}
