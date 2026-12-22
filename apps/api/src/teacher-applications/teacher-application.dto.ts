import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ADMIN_TEACHER_APPLICATION_FILTER_STATUSES,
  MAX_REJECTION_REASON_LENGTH,
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  PURCHASE_STATUSES,
  TEACHER_APPLICATION_STATUSES,
  type AdminTeacherApplicationApplicant,
  type AdminTeacherApplicationCounts,
  type AdminTeacherApplicationDetail,
  type AdminTeacherApplicationDetailResponse,
  type AdminTeacherApplicationFilterStatus,
  type AdminTeacherApplicationListResponse,
  type AdminTeacherApplicationReviewer,
  type AdminTeacherApplicationSummary,
  type ApproveTeacherApplicationInput,
  type CurrentUser,
  type MyTeacherApplicationResponse,
  type NationalIdDocumentSummary,
  type NationalIdMimeType,
  type RejectTeacherApplicationInput,
  type SaveTeacherApplicationDraftInput,
  type TeacherApplication,
  type TeacherApplicationResponse,
  type TeacherApplicationSelectionInput,
  type TeacherApplicationSelectionItem,
  type TeacherApplicationStatus,
  type TeacherDashboardApplicationSummary,
  type TeacherDashboardResponse,
  type TeacherEarnings,
  type TeacherSale,
  type TeachingPermissionItem,
} from '@ma3afer/shared';
import { TeacherProfileDto } from './teacher-profile.dto';
import { CurrentUserResponseDto } from '../auth/auth.dto';
import { GradeSummaryDto, SubjectItemDto } from '../catalog/catalog.dto';
import { PayoutMinimumDto, PayoutRequestDto } from '../ledger/payouts.dto';

export class TeacherApplicationSelectionInputDto implements TeacherApplicationSelectionInput {
  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;
}

export class SaveTeacherApplicationDraftDto implements SaveTeacherApplicationDraftInput {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '+201012345678',
  })
  phone?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 6,
    minimum: 0,
    maximum: 60,
  })
  yearsOfExperience?: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  })
  sampleVideoUrl?: string | null;

  @ApiPropertyOptional({
    type: [TeacherApplicationSelectionInputDto],
  })
  requestedSelections?: TeacherApplicationSelectionInputDto[];
}

export class NationalIdDocumentSummaryDto implements NationalIdDocumentSummary {
  @ApiProperty({ example: 'national-id.png' })
  fileName!: string;

  @ApiProperty({
    enum: [...NATIONAL_ID_ALLOWED_MIME_TYPES],
    example: 'image/png',
  })
  mimeType!: NationalIdMimeType;

  @ApiProperty({ example: 102400 })
  sizeBytes!: number;

  @ApiProperty({ format: 'date-time' })
  uploadedAt!: string;
}

export class TeacherApplicationSelectionItemDto implements TeacherApplicationSelectionItem {
  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ type: SubjectItemDto })
  subject!: SubjectItemDto;

  @ApiProperty({ type: GradeSummaryDto })
  grade!: GradeSummaryDto;

  @ApiProperty({ example: true })
  isCatalogValid!: boolean;
}

export class TeacherApplicationDto implements TeacherApplication {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    enum: [...TEACHER_APPLICATION_STATUSES],
    example: 'DRAFT',
  })
  status!: TeacherApplicationStatus;

  @ApiProperty({ type: String, nullable: true, example: '+201012345678' })
  phone!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 6 })
  yearsOfExperience!: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  })
  sampleVideoUrl!: string | null;

  @ApiProperty({
    type: NationalIdDocumentSummaryDto,
    nullable: true,
  })
  nationalIdDocument!: NationalIdDocumentSummaryDto | null;

  @ApiProperty({ type: [TeacherApplicationSelectionItemDto] })
  requestedSelections!: TeacherApplicationSelectionItemDto[];

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  submittedAt!: string | null;

  @ApiProperty({ example: false })
  phoneVerified!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  phoneVerifiedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rejectionReason!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class MyTeacherApplicationResponseDto implements MyTeacherApplicationResponse {
  @ApiProperty({ type: TeacherApplicationDto, nullable: true })
  application!: TeacherApplicationDto | null;
}

export class TeacherApplicationResponseDto implements TeacherApplicationResponse {
  @ApiProperty({ type: TeacherApplicationDto })
  application!: TeacherApplicationDto;
}

export class TeachingPermissionItemDto implements TeachingPermissionItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ type: SubjectItemDto })
  subject!: SubjectItemDto;

  @ApiProperty({ type: GradeSummaryDto })
  grade!: GradeSummaryDto;

  @ApiProperty({ format: 'date-time' })
  grantedAt!: string;
}

class ReviewSubmissionDto {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 0,
    description:
      'Submission number from the Admin detail. Defaults to the first submission (1).',
  })
  submissionNumber?: number;
}

export class ApproveTeacherApplicationDto
  extends ReviewSubmissionDto
  implements ApproveTeacherApplicationInput
{
  @ApiProperty({ enum: [true], example: true })
  phoneVerified!: true;

  @ApiProperty({ type: [TeacherApplicationSelectionInputDto] })
  permissions!: TeacherApplicationSelectionInputDto[];
}

export class RejectTeacherApplicationDto
  extends ReviewSubmissionDto
  implements RejectTeacherApplicationInput
{
  @ApiProperty({
    type: String,
    minLength: 1,
    maxLength: MAX_REJECTION_REASON_LENGTH,
    example: 'يرجى إعادة رفع صورة أوضح للبطاقة الشخصية.',
  })
  reason!: string;
}

export class AdminTeacherApplicationApplicantDto implements AdminTeacherApplicationApplicant {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  avatarUrl!: string | null;
}

export class AdminTeacherApplicationReviewerDto implements AdminTeacherApplicationReviewer {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;
}

export class AdminTeacherApplicationSummaryDto implements AdminTeacherApplicationSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    enum: [...ADMIN_TEACHER_APPLICATION_FILTER_STATUSES],
    example: 'SUBMITTED',
  })
  status!: AdminTeacherApplicationFilterStatus;

  @ApiProperty({ type: AdminTeacherApplicationApplicantDto })
  applicant!: AdminTeacherApplicationApplicantDto;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ example: false })
  phoneVerified!: boolean;

  @ApiProperty({ type: Number, nullable: true })
  yearsOfExperience!: number | null;

  @ApiProperty({ example: 2 })
  requestedSelectionsCount!: number;

  @ApiProperty({ example: 0 })
  grantedPermissionsCount!: number;

  @ApiProperty({ example: true })
  hasNationalIdDocument!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  submittedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rejectionReason!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class AdminTeacherApplicationCountsDto implements AdminTeacherApplicationCounts {
  @ApiProperty({ example: 2 })
  submitted!: number;

  @ApiProperty({ example: 1 })
  approved!: number;

  @ApiProperty({ example: 0 })
  rejected!: number;
}

export class AdminTeacherApplicationListResponseDto implements AdminTeacherApplicationListResponse {
  @ApiProperty({ type: [AdminTeacherApplicationSummaryDto] })
  applications!: AdminTeacherApplicationSummaryDto[];

  @ApiProperty({ type: AdminTeacherApplicationCountsDto })
  counts!: AdminTeacherApplicationCountsDto;
}

export class AdminTeacherApplicationDetailDto
  extends TeacherApplicationDto
  implements AdminTeacherApplicationDetail
{
  @ApiProperty({ type: 'integer', minimum: 0 })
  submissionNumber!: number;

  @ApiProperty({ type: AdminTeacherApplicationApplicantDto })
  applicant!: AdminTeacherApplicationApplicantDto;

  @ApiProperty({ type: AdminTeacherApplicationReviewerDto, nullable: true })
  reviewedBy!: AdminTeacherApplicationReviewerDto | null;

  @ApiProperty({ type: [TeachingPermissionItemDto] })
  grantedPermissions!: TeachingPermissionItemDto[];
}

export class AdminTeacherApplicationDetailResponseDto implements AdminTeacherApplicationDetailResponse {
  @ApiProperty({ type: AdminTeacherApplicationDetailDto })
  application!: AdminTeacherApplicationDetailDto;
}

export class TeacherDashboardApplicationSummaryDto implements TeacherDashboardApplicationSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['APPROVED'], example: 'APPROVED' })
  status!: 'APPROVED';

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ example: true })
  phoneVerified!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  phoneVerifiedAt!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  yearsOfExperience!: number | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approvedAt!: string | null;
}

class TeacherSaleDto implements TeacherSale {
  @ApiProperty({ enum: PURCHASE_STATUSES })
  status!: TeacherSale['status'];

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  postedAt!: string;

  @ApiProperty({ enum: ['LECTURE', 'PACKAGE'] })
  targetType!: 'LECTURE' | 'PACKAGE';

  @ApiProperty({ format: 'uuid' })
  targetId!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  courseTitle!: string;

  @ApiProperty({ type: 'integer' })
  pricePiasters!: number;

  @ApiProperty({ type: 'integer' })
  commissionRateBps!: number;

  @ApiProperty({ type: 'integer' })
  commissionPiasters!: number;

  @ApiProperty({ type: 'integer' })
  earningPiasters!: number;
}

class TeacherEarningsDto extends PayoutMinimumDto implements TeacherEarnings {
  @ApiProperty({ type: 'integer', minimum: 0 })
  requestedPiasters!: number;

  @ApiProperty({ type: 'integer' })
  spendablePiasters!: number;

  @ApiProperty({ type: [PayoutRequestDto] })
  payoutRequests!: PayoutRequestDto[];

  @ApiProperty({ type: 'integer' })
  pendingPiasters!: number;

  @ApiProperty({ type: 'integer' })
  availablePiasters!: number;

  @ApiProperty({ type: 'integer' })
  withdrawnPiasters!: number;

  @ApiProperty({ type: 'integer' })
  batchDeductionsPiasters!: number;

  @ApiProperty({ type: [TeacherSaleDto] })
  sales!: TeacherSaleDto[];
}

export class TeacherDashboardResponseDto implements TeacherDashboardResponse {
  @ApiProperty({ type: TeacherEarningsDto })
  earnings!: TeacherEarningsDto;

  @ApiProperty({ type: CurrentUserResponseDto })
  user!: CurrentUser;

  @ApiProperty({ type: TeacherProfileDto })
  profile!: TeacherProfileDto;

  @ApiProperty({ type: TeacherDashboardApplicationSummaryDto })
  application!: TeacherDashboardApplicationSummaryDto;

  @ApiProperty({ type: [TeachingPermissionItemDto] })
  permissions!: TeachingPermissionItemDto[];
}
