import {
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  courseIdSchema,
  lectureIdSchema,
  lectureItemIdSchema,
} from '@ma3afer/shared';
import type { Response } from 'express';
import { Public } from '../auth/decorators';
import { parseWithZod } from '../common/zod-validation';
import {
  PublicCourseDetailResponseDto,
  PublicCourseLectureDetailResponseDto,
} from './course-moderation.dto';
import { FreePreviewPlaybackResponseDto } from './lecture-videos.dto';
import { PublicCoursesService } from './public-courses.service';

@ApiTags('public-courses')
@Controller('courses')
export class PublicCoursesController {
  constructor(private readonly publicCoursesService: PublicCoursesService) {}

  @Public()
  @Get(':courseId')
  @ApiOperation({
    operationId: 'getPublicCourse',
    summary:
      'Retrieve a PUBLISHED Course and its ordered public outline of published Lectures',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: PublicCourseDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiNotFoundResponse({ description: 'Published Course not found' })
  getPublicCourse(
    @Param('courseId') rawCourseId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.publicCoursesService.getPublicCourse(courseId);
  }

  @Public()
  @Get(':courseId/lectures/:lectureId')
  @ApiOperation({
    operationId: 'getPublicCourseLecture',
    summary:
      'Retrieve a single published Lecture inside a PUBLISHED Course for direct public reads',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: PublicCourseLectureDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId or lectureId' })
  @ApiNotFoundResponse({
    description: 'Published Course or published Lecture not found',
  })
  getPublicCourseLecture(
    @Param('courseId') rawCourseId: string,
    @Param('lectureId') rawLectureId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicCourseLectureDetailResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    const lectureId = parseWithZod(lectureIdSchema, rawLectureId);
    return this.publicCoursesService.getPublicCourseLecture(
      courseId,
      lectureId,
    );
  }

  @Public()
  @Post(':courseId/lectures/:lectureId/items/:itemId/video/playback')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'authorizeFreePreviewPlayback',
    summary:
      'Authorize signed playback of a READY Video in a published Free Preview',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: FreePreviewPlaybackResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid resource IDs' })
  @ApiNotFoundResponse({ description: 'Free Preview unavailable' })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Stream signing unavailable',
  })
  authorizeFreePreviewPlayback(
    @Param('courseId') courseId: string,
    @Param('lectureId') lectureId: string,
    @Param('itemId') itemId: string,
  ): Promise<FreePreviewPlaybackResponseDto> {
    return this.publicCoursesService.authorizeFreePreviewPlayback({
      courseId: parseWithZod(courseIdSchema, courseId),
      lectureId: parseWithZod(lectureIdSchema, lectureId),
      itemId: parseWithZod(lectureItemIdSchema, itemId),
    });
  }
}
