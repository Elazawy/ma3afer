import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QuizGateDto {
  @ApiProperty({ format: 'uuid' })
  lectureId!: string;
  @ApiProperty({ format: 'uuid' })
  itemId!: string;
  @ApiProperty()
  title!: string;
  @ApiProperty()
  passingScorePercent!: number;
  @ApiProperty()
  failed!: boolean;
  @ApiProperty()
  needsAccess!: boolean;
}

export class StudyForbiddenDto {
  @ApiProperty()
  statusCode!: number;
  @ApiProperty()
  message!: string;
  @ApiPropertyOptional()
  code?: string;
  @ApiPropertyOptional({ type: QuizGateDto })
  gate?: QuizGateDto;
}
