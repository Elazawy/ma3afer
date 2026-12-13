import { ApiProperty } from '@nestjs/swagger';
import type {
  AdminApprovedTeacherListResponse,
  AdminApprovedTeacherSummary,
  AdminTeacherPermissionsResponse,
  GrantTeachingPermissionInput,
  GrantTeachingPermissionResponse,
  RevokeTeachingPermissionResponse,
} from '@ma3afer/shared';
import { TeachingPermissionItemDto } from './teacher-application.dto';

export class GrantTeachingPermissionDto implements GrantTeachingPermissionInput {
  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;
}

export class AdminApprovedTeacherSummaryDto implements AdminApprovedTeacherSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  avatarUrl!: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approvedAt!: string | null;

  @ApiProperty({ example: 2 })
  permissionsCount!: number;
}

export class AdminApprovedTeacherListResponseDto implements AdminApprovedTeacherListResponse {
  @ApiProperty({ type: [AdminApprovedTeacherSummaryDto] })
  teachers!: AdminApprovedTeacherSummaryDto[];
}

export class AdminTeacherPermissionsResponseDto implements AdminTeacherPermissionsResponse {
  @ApiProperty({ type: AdminApprovedTeacherSummaryDto })
  teacher!: AdminApprovedTeacherSummaryDto;

  @ApiProperty({ type: [TeachingPermissionItemDto] })
  permissions!: TeachingPermissionItemDto[];
}

export class GrantTeachingPermissionResponseDto implements GrantTeachingPermissionResponse {
  @ApiProperty({ type: TeachingPermissionItemDto })
  permission!: TeachingPermissionItemDto;

  @ApiProperty({ type: [TeachingPermissionItemDto] })
  permissions!: TeachingPermissionItemDto[];
}

export class RevokeTeachingPermissionResponseDto implements RevokeTeachingPermissionResponse {
  @ApiProperty({ format: 'uuid' })
  revokedPermissionId!: string;

  @ApiProperty({ type: [TeachingPermissionItemDto] })
  permissions!: TeachingPermissionItemDto[];
}
