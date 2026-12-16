import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { StorageModule } from '../storage/storage.module';
import { AdminTeacherApplicationsController } from './admin-teacher-applications.controller';
import { AdminTeacherApplicationsService } from './admin-teacher-applications.service';
import { AdminTeachingPermissionsController } from './admin-teaching-permissions.controller';
import { AdminTeachingPermissionsService } from './admin-teaching-permissions.service';
import { TeacherApplicationController } from './teacher-application.controller';
import { TeacherApplicationService } from './teacher-application.service';
import { TeacherDashboardController } from './teacher-dashboard.controller';
import { TeacherDashboardService } from './teacher-dashboard.service';
import { TeacherProfileController } from './teacher-profile.controller';
import { TeacherProfileService } from './teacher-profile.service';

@Module({
  imports: [AuthCoreModule, StorageModule],
  controllers: [
    TeacherProfileController,
    TeacherApplicationController,
    TeacherDashboardController,
    AdminTeacherApplicationsController,
    AdminTeachingPermissionsController,
  ],
  providers: [
    TeacherProfileService,
    TeacherApplicationService,
    TeacherDashboardService,
    AdminTeacherApplicationsService,
    AdminTeachingPermissionsService,
  ],
  exports: [
    TeacherApplicationService,
    TeacherDashboardService,
    AdminTeacherApplicationsService,
  ],
})
export class TeacherApplicationModule {}
