import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { AdminStudentDevicesController } from './admin-student-devices.controller';
import { AdminStudentDevicesService } from './admin-student-devices.service';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';

@Module({
  imports: [AuthCoreModule],
  controllers: [DevicesController, AdminStudentDevicesController],
  providers: [DevicesService, AdminStudentDevicesService],
  exports: [DevicesService],
})
export class DevicesModule {}
