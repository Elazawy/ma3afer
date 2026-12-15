import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { BunnyStorageModule } from '../bunny-storage/bunny-storage.module';
import { BunnyStreamModule } from '../bunny-stream/bunny-stream.module';
import { BunnyStreamWebhookController } from './bunny-stream-webhook.controller';
import { TeacherCourseOutlineController } from './teacher-course-outline.controller';
import { TeacherCourseOutlineService } from './teacher-course-outline.service';
import { TeacherCoursesController } from './teacher-courses.controller';
import { TeacherCoursesService } from './teacher-courses.service';
import { TeacherLectureAttachmentsController } from './teacher-lecture-attachments.controller';
import { TeacherLectureAttachmentsService } from './teacher-lecture-attachments.service';
import { TeacherLectureQuizzesController } from './teacher-lecture-quizzes.controller';
import { TeacherLectureQuizzesService } from './teacher-lecture-quizzes.service';
import { TeacherLectureVideosController } from './teacher-lecture-videos.controller';
import { TeacherLectureVideosService } from './teacher-lecture-videos.service';

@Module({
  imports: [AuthCoreModule, BunnyStorageModule, BunnyStreamModule],
  controllers: [
    TeacherCoursesController,
    TeacherCourseOutlineController,
    TeacherLectureAttachmentsController,
    TeacherLectureQuizzesController,
    TeacherLectureVideosController,
    BunnyStreamWebhookController,
  ],
  providers: [
    TeacherCoursesService,
    TeacherCourseOutlineService,
    TeacherLectureAttachmentsService,
    TeacherLectureQuizzesService,
    TeacherLectureVideosService,
  ],
  exports: [
    TeacherCoursesService,
    TeacherCourseOutlineService,
    TeacherLectureAttachmentsService,
    TeacherLectureQuizzesService,
    TeacherLectureVideosService,
  ],
})
export class CoursesModule {}
