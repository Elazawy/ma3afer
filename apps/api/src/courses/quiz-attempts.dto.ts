import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MAX_QUIZ_QUESTIONS,
  QUIZ_QUESTION_TYPES,
  type QuizQuestionType,
} from '@ma3afer/shared';
import { z } from 'zod';

class StudentQuizOptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty()
  text!: string;
  @ApiPropertyOptional({ format: 'uri' })
  imageUrl?: string;
}

class StudentQuizQuestionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty({ enum: QUIZ_QUESTION_TYPES })
  type!: QuizQuestionType;
  @ApiProperty()
  prompt!: string;
  @ApiPropertyOptional({ format: 'uri' })
  imageUrl?: string;
  @ApiProperty({ type: [StudentQuizOptionDto] })
  options!: StudentQuizOptionDto[];
}

export class QuizAttemptDto {
  @ApiPropertyOptional({ minimum: 0 })
  remainingMs?: number;

  @ApiProperty({ format: 'uuid' })
  attemptId!: string;
  @ApiProperty()
  passingScorePercent!: number;
  @ApiProperty({ type: [StudentQuizQuestionDto] })
  questions!: StudentQuizQuestionDto[];
}

export const quizSubmissionSchema = z.strictObject({
  answers: z
    .array(z.strictObject({ questionId: z.uuid(), optionId: z.uuid() }))
    .min(1)
    .max(MAX_QUIZ_QUESTIONS),
});

export type QuizSubmission = z.infer<typeof quizSubmissionSchema>;
type QuizAnswer = QuizSubmission['answers'][number];

class QuizAnswerDto implements QuizAnswer {
  @ApiProperty({ format: 'uuid' })
  questionId!: string;
  @ApiProperty({ format: 'uuid' })
  optionId!: string;
}

export class QuizSubmissionDto implements QuizSubmission {
  @ApiProperty({
    type: [QuizAnswerDto],
    minItems: 1,
    maxItems: MAX_QUIZ_QUESTIONS,
  })
  answers!: QuizAnswerDto[];
}

export class QuizResultDto {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;
  @ApiProperty()
  passingScorePercent!: number;
  @ApiProperty()
  questionCount!: number;
  @ApiProperty()
  correctCount!: number;
  @ApiProperty()
  passed!: boolean;
}
