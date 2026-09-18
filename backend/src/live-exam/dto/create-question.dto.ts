import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsNumber,
  IsArray,
  IsObject,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export enum QuestionType {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
  NUMERICAL = 'NUMERICAL',
  SHORT_ANSWER = 'SHORT_ANSWER',
}

export enum QuestionDifficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export class CreateQuestionDto {
  @ApiProperty({ description: 'Course UUID' })
  @IsString()
  @IsNotEmpty()
  courseId: string;

  @ApiProperty({ description: 'Subject UUID' })
  @IsString()
  @IsNotEmpty()
  subjectId: string;

  @ApiProperty({ description: 'Question text with markdown / LaTeX support' })
  @IsString()
  @IsNotEmpty()
  questionText: string;

  @ApiProperty({ enum: QuestionType, default: QuestionType.SINGLE_CHOICE })
  @IsEnum(QuestionType)
  questionType: QuestionType;

  @ApiPropertyOptional({ description: 'Marks awarded for correct answer', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  marks?: number;

  @ApiPropertyOptional({ description: 'Negative marks penalty for incorrect answer', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  negativeMarks?: number;

  @ApiPropertyOptional({ description: 'Explanation shown after exam review window' })
  @IsOptional()
  @IsString()
  explanation?: string;

  @ApiPropertyOptional({ enum: QuestionDifficulty, default: QuestionDifficulty.MEDIUM })
  @IsOptional()
  @IsEnum(QuestionDifficulty)
  difficulty?: QuestionDifficulty;

  @ApiProperty({
    description: 'Array of option objects: [{ id: "opt_1", text: "Option A" }]',
    example: [
      { id: 'opt_1', text: 'HyperText Markup Language' },
      { id: 'opt_2', text: 'HighText Machine Language' },
    ],
  })
  @IsArray()
  options: Array<{ id: string; text: string }>;

  @ApiProperty({
    description: 'Correct answer structure: { selectedOptionIds: ["opt_1"] } or { numericalValue: 42, tolerance: 0.1 }',
    example: { selectedOptionIds: ['opt_1'] },
  })
  @IsObject()
  correctAnswer: Record<string, any>;

  @ApiPropertyOptional({ description: 'Custom metadata/tags', default: {} })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
