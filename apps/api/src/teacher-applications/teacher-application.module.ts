import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { StorageModule } from '../storage/storage.module';
import { AdminTeacherApplicationsController } from './admin-teacher-applications.controller';
import { AdminTeacherApplicationsService } from './admin-teacher-applications.service';
import { TeacherApplicationController } from './teacher-application.controller';
import { TeacherApplicationService } from './teacher-application.service';
import { TeacherDashboardController } from './teacher-dashboard.controller';
import { TeacherDashboardService } from './teacher-dashboard.service';

@Module({
  imports: [AuthCoreModule, StorageModule],
  controllers: [
    TeacherApplicationController,
    TeacherDashboardController,
    AdminTeacherApplicationsController,
  ],
  providers: [
    TeacherApplicationService,
    TeacherDashboardService,
    AdminTeacherApplicationsService,
  ],
  exports: [
    TeacherApplicationService,
    TeacherDashboardService,
    AdminTeacherApplicationsService,
  ],
})
export class TeacherApplicationModule {}
