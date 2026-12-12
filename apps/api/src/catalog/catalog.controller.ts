import { Controller, Get, Param, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { catalogEntityIdSchema } from '@ma3afer/shared';
import type { Response } from 'express';
import { Public } from '../auth/decorators';
import { parseWithZod } from '../common/zod-validation';
import {
  AcademicCatalogResponseDto,
  GradeTrackSubjectsResponseDto,
  TeachingCatalogResponseDto,
} from './catalog.dto';
import { CatalogService } from './catalog.service';

@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Public()
  @Get('grades')
  @ApiOperation({
    operationId: 'getAcademicCatalog',
    summary:
      'List seeded Egyptian General Secondary & Baccalaureate Grades and Tracks',
  })
  @ApiOkResponse({ type: AcademicCatalogResponseDto })
  getAcademicCatalog(
    @Res({ passthrough: true }) res: Response,
  ): Promise<AcademicCatalogResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.catalogService.getAcademicCatalog();
  }

  @Public()
  @Get('grades/:gradeId/tracks/:trackId/subjects')
  @ApiOperation({
    operationId: 'getGradeTrackSubjects',
    summary:
      'List Subjects currently offered for a valid Grade and Track pairing',
  })
  @ApiParam({ name: 'gradeId', type: String, format: 'uuid' })
  @ApiParam({ name: 'trackId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: GradeTrackSubjectsResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid gradeId or trackId' })
  @ApiNotFoundResponse({
    description: 'Grade-Track pairing not found in catalog',
  })
  getGradeTrackSubjects(
    @Param('gradeId') rawGradeId: string,
    @Param('trackId') rawTrackId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GradeTrackSubjectsResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    const gradeId = parseWithZod(catalogEntityIdSchema, rawGradeId);
    const trackId = parseWithZod(catalogEntityIdSchema, rawTrackId);
    return this.catalogService.getGradeTrackSubjects(gradeId, trackId);
  }

  @Public()
  @Get('teaching-options')
  @ApiOperation({
    operationId: 'getTeachingCatalog',
    summary:
      'List Grades with deduplicated Subjects backed by active Subject Offerings for Teacher Applications',
  })
  @ApiOkResponse({ type: TeachingCatalogResponseDto })
  getTeachingCatalog(
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeachingCatalogResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.catalogService.getTeachingCatalog();
  }
}
