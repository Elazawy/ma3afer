import { ApiProperty } from '@nestjs/swagger';
import {
  egyptianGovernorateSchema,
  type EgyptianGovernorate,
  type StudentHomeResponse,
  type StudentProfile,
  type TeacherOnboardingResponse,
} from '@ma3afer/shared';
import { CurrentUserResponseDto } from '../auth/auth.dto';
import { GradeSummaryDto, TrackItemDto } from '../catalog/catalog.dto';

export class CompleteStudentOnboardingDto {
  @ApiProperty({ type: String, example: 'أحمد محمد علي' })
  fullNameAr!: string;

  @ApiProperty({ type: String, example: '01012345678' })
  phone!: string;

  @ApiProperty({ type: String, example: '01198765432' })
  parentPhone!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  trackId!: string;

  @ApiProperty({
    enum: [...egyptianGovernorateSchema.options],
    example: 'CAIRO',
  })
  governorate!: EgyptianGovernorate;
}

export class StudentProfileDto implements StudentProfile {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'أحمد محمد علي' })
  fullNameAr!: string;

  @ApiProperty({ example: '+201012345678' })
  phone!: string;

  @ApiProperty({ example: false })
  phoneVerified!: boolean;

  @ApiProperty({ example: '+201198765432' })
  parentPhone!: string;

  @ApiProperty({
    enum: [...egyptianGovernorateSchema.options],
    example: 'CAIRO',
  })
  governorate!: EgyptianGovernorate;

  @ApiProperty({ example: 'القاهرة' })
  governorateNameAr!: string;

  @ApiProperty({ type: GradeSummaryDto })
  grade!: GradeSummaryDto;

  @ApiProperty({ type: TrackItemDto })
  track!: TrackItemDto;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class StudentHomeResponseDto implements StudentHomeResponse {
  @ApiProperty({ type: CurrentUserResponseDto })
  user!: CurrentUserResponseDto;

  @ApiProperty({ type: StudentProfileDto })
  profile!: StudentProfileDto;

  @ApiProperty({ example: 1 })
  registeredDevicesCount!: number;

  @ApiProperty({ example: 2 })
  maxRegisteredDevices!: number;
}

export class TeacherOnboardingResponseDto implements TeacherOnboardingResponse {
  @ApiProperty({ type: CurrentUserResponseDto })
  user!: CurrentUserResponseDto;

  @ApiProperty({ enum: ['/teacher/apply'], example: '/teacher/apply' })
  nextRoute!: '/teacher/apply';
}
