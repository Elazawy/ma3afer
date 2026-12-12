import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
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
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { catalogEntityIdSchema } from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import {
  AdminGradeItemDto,
  AdminGradesResponseDto,
  AdminSubjectItemDto,
  AdminSubjectOfferingItemDto,
  AdminSubjectOfferingsResponseDto,
  AdminSubjectsResponseDto,
  AdminTrackItemDto,
  AdminTracksResponseDto,
  AssociateGradeTrackDto,
  CatalogDeleteResponseDto,
  CreateGradeDto,
  CreateSubjectDto,
  CreateSubjectOfferingDto,
  CreateTrackDto,
  GradeTrackDeleteResponseDto,
  UpdateGradeDto,
  UpdateSubjectDto,
  UpdateSubjectOfferingDto,
  UpdateTrackDto,
} from './catalog.dto';
import { CatalogService } from './catalog.service';

@ApiTags('admin-catalog')
@Roles(UserRole.ADMIN)
@Controller('admin/catalog')
export class AdminCatalogController {
  constructor(
    private readonly catalogService: CatalogService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get('grades')
  @ApiOperation({
    operationId: 'listAdminGrades',
    summary: 'List all Grades, their paired Tracks, and usage counts (Admin)',
  })
  @ApiOkResponse({ type: AdminGradesResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  listGrades(
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminGradesResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.catalogService.listAdminGrades();
  }

  @Post('grades')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'createGrade',
    summary: 'Create a Grade in the academic catalog (Admin)',
  })
  @ApiBody({ type: CreateGradeDto })
  @ApiCreatedResponse({ type: AdminGradeItemDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiConflictResponse({ description: 'Duplicate Grade slug' })
  createGrade(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminGradeItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    return this.catalogService.createGrade(body);
  }

  @Patch('grades/:gradeId')
  @ApiOperation({
    operationId: 'updateGrade',
    summary: 'Update a Grade name, slug, or sort order (Admin)',
  })
  @ApiParam({ name: 'gradeId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateGradeDto })
  @ApiOkResponse({ type: AdminGradeItemDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Grade not found' })
  @ApiConflictResponse({ description: 'Duplicate Grade slug' })
  updateGrade(
    @Param('gradeId') rawGradeId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminGradeItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const gradeId = parseWithZod(catalogEntityIdSchema, rawGradeId);
    return this.catalogService.updateGrade(gradeId, body);
  }

  @Delete('grades/:gradeId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'deleteGrade',
    summary: 'Remove an unused Grade from the academic catalog (Admin)',
  })
  @ApiParam({ name: 'gradeId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CatalogDeleteResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid gradeId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Grade not found' })
  @ApiConflictResponse({
    description: 'Grade is in use by Student profiles or Subject Offerings',
  })
  deleteGrade(
    @Param('gradeId') rawGradeId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CatalogDeleteResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const gradeId = parseWithZod(catalogEntityIdSchema, rawGradeId);
    return this.catalogService.deleteGrade(gradeId);
  }

  @Get('tracks')
  @ApiOperation({
    operationId: 'listAdminTracks',
    summary: 'List all Tracks and their usage counts (Admin)',
  })
  @ApiOkResponse({ type: AdminTracksResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  listTracks(
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTracksResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.catalogService.listAdminTracks();
  }

  @Post('tracks')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'createTrack',
    summary: 'Create a Track in the academic catalog (Admin)',
  })
  @ApiBody({ type: CreateTrackDto })
  @ApiCreatedResponse({ type: AdminTrackItemDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiConflictResponse({ description: 'Duplicate Track slug' })
  createTrack(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTrackItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    return this.catalogService.createTrack(body);
  }

  @Patch('tracks/:trackId')
  @ApiOperation({
    operationId: 'updateTrack',
    summary: 'Update a Track name, slug, system, or sort order (Admin)',
  })
  @ApiParam({ name: 'trackId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateTrackDto })
  @ApiOkResponse({ type: AdminTrackItemDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Track not found' })
  @ApiConflictResponse({ description: 'Duplicate Track slug' })
  updateTrack(
    @Param('trackId') rawTrackId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTrackItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const trackId = parseWithZod(catalogEntityIdSchema, rawTrackId);
    return this.catalogService.updateTrack(trackId, body);
  }

  @Delete('tracks/:trackId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'deleteTrack',
    summary: 'Remove an unused Track from the academic catalog (Admin)',
  })
  @ApiParam({ name: 'trackId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CatalogDeleteResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid trackId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Track not found' })
  @ApiConflictResponse({
    description: 'Track is in use by Student profiles or Subject Offerings',
  })
  deleteTrack(
    @Param('trackId') rawTrackId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CatalogDeleteResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const trackId = parseWithZod(catalogEntityIdSchema, rawTrackId);
    return this.catalogService.deleteTrack(trackId);
  }

  @Post('grades/:gradeId/tracks')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'associateTrackWithGrade',
    summary: 'Associate an existing Track with an existing Grade (Admin)',
  })
  @ApiParam({ name: 'gradeId', type: String, format: 'uuid' })
  @ApiBody({ type: AssociateGradeTrackDto })
  @ApiCreatedResponse({ type: AdminGradeItemDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Grade or Track not found' })
  @ApiConflictResponse({ description: 'Grade-Track pairing already exists' })
  associateTrackWithGrade(
    @Param('gradeId') rawGradeId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminGradeItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const gradeId = parseWithZod(catalogEntityIdSchema, rawGradeId);
    return this.catalogService.associateTrackWithGrade(gradeId, body);
  }

  @Delete('grades/:gradeId/tracks/:trackId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'disassociateTrackFromGrade',
    summary: 'Disassociate an unused Track from a Grade (Admin)',
  })
  @ApiParam({ name: 'gradeId', type: String, format: 'uuid' })
  @ApiParam({ name: 'trackId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: GradeTrackDeleteResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid gradeId or trackId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Grade-Track pairing not found' })
  @ApiConflictResponse({
    description:
      'Grade-Track pairing is in use by Student profiles or Subject Offerings',
  })
  disassociateTrackFromGrade(
    @Param('gradeId') rawGradeId: string,
    @Param('trackId') rawTrackId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GradeTrackDeleteResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const gradeId = parseWithZod(catalogEntityIdSchema, rawGradeId);
    const trackId = parseWithZod(catalogEntityIdSchema, rawTrackId);
    return this.catalogService.disassociateTrackFromGrade(gradeId, trackId);
  }

  @Get('subjects')
  @ApiOperation({
    operationId: 'listAdminSubjects',
    summary: 'List all Subjects and their Subject Offering counts (Admin)',
  })
  @ApiOkResponse({ type: AdminSubjectsResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  listSubjects(
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSubjectsResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.catalogService.listAdminSubjects();
  }

  @Post('subjects')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'createSubject',
    summary: 'Create a Subject in the academic catalog (Admin)',
  })
  @ApiBody({ type: CreateSubjectDto })
  @ApiCreatedResponse({ type: AdminSubjectItemDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiConflictResponse({ description: 'Duplicate Subject slug' })
  createSubject(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSubjectItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    return this.catalogService.createSubject(body);
  }

  @Patch('subjects/:subjectId')
  @ApiOperation({
    operationId: 'updateSubject',
    summary: 'Update a Subject name, slug, or sort order (Admin)',
  })
  @ApiParam({ name: 'subjectId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateSubjectDto })
  @ApiOkResponse({ type: AdminSubjectItemDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Subject not found' })
  @ApiConflictResponse({ description: 'Duplicate Subject slug' })
  updateSubject(
    @Param('subjectId') rawSubjectId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSubjectItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const subjectId = parseWithZod(catalogEntityIdSchema, rawSubjectId);
    return this.catalogService.updateSubject(subjectId, body);
  }

  @Delete('subjects/:subjectId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'deleteSubject',
    summary: 'Remove an unused Subject from the academic catalog (Admin)',
  })
  @ApiParam({ name: 'subjectId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CatalogDeleteResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid subjectId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Subject not found' })
  @ApiConflictResponse({
    description: 'Subject is in use by Subject Offerings',
  })
  deleteSubject(
    @Param('subjectId') rawSubjectId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CatalogDeleteResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const subjectId = parseWithZod(catalogEntityIdSchema, rawSubjectId);
    return this.catalogService.deleteSubject(subjectId);
  }

  @Get('subject-offerings')
  @ApiOperation({
    operationId: 'listAdminSubjectOfferings',
    summary:
      'List Subject Offerings, optionally filtered by Grade, Track, or Subject (Admin)',
  })
  @ApiQuery({ name: 'gradeId', required: false, type: String, format: 'uuid' })
  @ApiQuery({ name: 'trackId', required: false, type: String, format: 'uuid' })
  @ApiQuery({
    name: 'subjectId',
    required: false,
    type: String,
    format: 'uuid',
  })
  @ApiOkResponse({ type: AdminSubjectOfferingsResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid filter query parameter' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  listSubjectOfferings(
    @Query('gradeId') gradeId: string | undefined,
    @Query('trackId') trackId: string | undefined,
    @Query('subjectId') subjectId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSubjectOfferingsResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.catalogService.listAdminSubjectOfferings({
      ...(gradeId ? { gradeId } : {}),
      ...(trackId ? { trackId } : {}),
      ...(subjectId ? { subjectId } : {}),
    });
  }

  @Post('subject-offerings')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'createSubjectOffering',
    summary:
      'Offer a Subject for a valid Grade-Track pairing in the catalog (Admin)',
  })
  @ApiBody({ type: CreateSubjectOfferingDto })
  @ApiCreatedResponse({ type: AdminSubjectOfferingItemDto })
  @ApiBadRequestResponse({
    description: 'Validation error or invalid Grade-Track pairing',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Subject not found' })
  @ApiConflictResponse({ description: 'Duplicate Subject Offering' })
  createSubjectOffering(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSubjectOfferingItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    return this.catalogService.createSubjectOffering(body);
  }

  @Patch('subject-offerings/:offeringId')
  @ApiOperation({
    operationId: 'updateSubjectOffering',
    summary:
      'Update a Subject Offering target Subject, Grade-Track pairing, or sort order (Admin)',
  })
  @ApiParam({ name: 'offeringId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateSubjectOfferingDto })
  @ApiOkResponse({ type: AdminSubjectOfferingItemDto })
  @ApiBadRequestResponse({
    description: 'Validation error or invalid Grade-Track pairing',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Subject Offering or Subject not found',
  })
  @ApiConflictResponse({ description: 'Duplicate Subject Offering' })
  updateSubjectOffering(
    @Param('offeringId') rawOfferingId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminSubjectOfferingItemDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const offeringId = parseWithZod(catalogEntityIdSchema, rawOfferingId);
    return this.catalogService.updateSubjectOffering(offeringId, body);
  }

  @Delete('subject-offerings/:offeringId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'deleteSubjectOffering',
    summary: 'Remove a Subject Offering from the academic catalog (Admin)',
  })
  @ApiParam({ name: 'offeringId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: CatalogDeleteResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid offeringId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Subject Offering not found' })
  deleteSubjectOffering(
    @Param('offeringId') rawOfferingId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CatalogDeleteResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);
    const offeringId = parseWithZod(catalogEntityIdSchema, rawOfferingId);
    return this.catalogService.deleteSubjectOffering(offeringId);
  }
}
