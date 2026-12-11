import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';
import { StudentController } from './student.controller';

@Module({
  imports: [AuthCoreModule],
  controllers: [OnboardingController, StudentController],
  providers: [OnboardingService],
  exports: [OnboardingService],
})
export class OnboardingModule {}
