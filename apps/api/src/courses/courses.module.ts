import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { TeacherCoursesController } from './teacher-courses.controller';
import { TeacherCoursesService } from './teacher-courses.service';

@Module({
  imports: [AuthCoreModule],
  controllers: [TeacherCoursesController],
  providers: [TeacherCoursesService],
  exports: [TeacherCoursesService],
})
export class CoursesModule {}
