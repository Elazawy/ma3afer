import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { TeacherCourseOutlineController } from './teacher-course-outline.controller';
import { TeacherCourseOutlineService } from './teacher-course-outline.service';
import { TeacherCoursesController } from './teacher-courses.controller';
import { TeacherCoursesService } from './teacher-courses.service';

@Module({
  imports: [AuthCoreModule],
  controllers: [TeacherCoursesController, TeacherCourseOutlineController],
  providers: [TeacherCoursesService, TeacherCourseOutlineService],
  exports: [TeacherCoursesService, TeacherCourseOutlineService],
})
export class CoursesModule {}
