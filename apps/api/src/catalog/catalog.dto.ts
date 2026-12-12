import { ApiProperty } from '@nestjs/swagger';
import {
  trackSystemSchema,
  type AcademicCatalogResponse,
  type GradeSummary,
  type GradeWithTracks,
  type TrackItem,
  type TrackSystem,
} from '@ma3afer/shared';

export class TrackItemDto implements TrackItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'baccalaureate-medicine-life-sciences' })
  slug!: string;

  @ApiProperty({ example: 'مسار الطب وعلوم الحياة' })
  nameAr!: string;

  @ApiProperty({
    enum: [...trackSystemSchema.options],
    example: 'BACCALAUREATE',
  })
  system!: TrackSystem;

  @ApiProperty({ example: 3 })
  sortOrder!: number;
}

export class GradeSummaryDto implements GradeSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'secondary-2' })
  slug!: string;

  @ApiProperty({ example: 'الصف الثاني الثانوي' })
  nameAr!: string;

  @ApiProperty({ example: 2 })
  sortOrder!: number;
}

export class GradeWithTracksDto
  extends GradeSummaryDto
  implements GradeWithTracks
{
  @ApiProperty({ type: [TrackItemDto] })
  tracks!: TrackItemDto[];
}

export class AcademicCatalogResponseDto implements AcademicCatalogResponse {
  @ApiProperty({ type: [GradeWithTracksDto] })
  grades!: GradeWithTracksDto[];
}
