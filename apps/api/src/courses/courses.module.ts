import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { BunnyStreamModule } from '../bunny-stream/bunny-stream.module';
import { BunnyStreamWebhookController } from './bunny-stream-webhook.controller';
import { TeacherCourseOutlineController } from './teacher-course-outline.controller';
import { TeacherCourseOutlineService } from './teacher-course-outline.service';
import { TeacherCoursesController } from './teacher-courses.controller';
import { TeacherCoursesService } from './teacher-courses.service';
import { TeacherLectureVideosController } from './teacher-lecture-videos.controller';
import { TeacherLectureVideosService } from './teacher-lecture-videos.service';

@Module({
  imports: [AuthCoreModule, BunnyStreamModule],
  controllers: [
    TeacherCoursesController,
    TeacherCourseOutlineController,
    TeacherLectureVideosController,
    BunnyStreamWebhookController,
  ],
  providers: [
    TeacherCoursesService,
    TeacherCourseOutlineService,
    TeacherLectureVideosService,
  ],
  exports: [
    TeacherCoursesService,
    TeacherCourseOutlineService,
    TeacherLectureVideosService,
  ],
})
export class CoursesModule {}
