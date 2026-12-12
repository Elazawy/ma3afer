import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { StorageModule } from '../storage/storage.module';
import { TeacherApplicationController } from './teacher-application.controller';
import { TeacherApplicationService } from './teacher-application.service';

@Module({
  imports: [AuthCoreModule, StorageModule],
  controllers: [TeacherApplicationController],
  providers: [TeacherApplicationService],
  exports: [TeacherApplicationService],
})
export class TeacherApplicationModule {}
