import { ApiProperty } from '@nestjs/swagger';
import {
  TEACHER_APPLICATION_STATUSES,
  userRoleSchema,
  type CurrentUser,
  type LogoutResponse,
  type TeacherApplicationStatus,
  type UserRole,
} from '@ma3afer/shared';

export class CurrentUserResponseDto implements CurrentUser {
  @ApiProperty({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id!: string;

  @ApiProperty({
    type: String,
    format: 'email',
    nullable: true,
    example: 'student@example.com',
  })
  email!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'أحمد علي',
  })
  displayName!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://lh3.googleusercontent.com/a/example',
  })
  avatarUrl!: string | null;

  @ApiProperty({ enum: [...userRoleSchema.options], example: 'STUDENT' })
  role!: UserRole;

  @ApiProperty({ example: false })
  onboardingCompleted!: boolean;

  @ApiProperty({
    type: String,
    enum: [...TEACHER_APPLICATION_STATUSES],
    nullable: true,
    example: null,
  })
  teacherApplicationStatus!: TeacherApplicationStatus | null;
}

export class LogoutResponseDto implements LogoutResponse {
  @ApiProperty({ example: true })
  ok!: boolean;
}
