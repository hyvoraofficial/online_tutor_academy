import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsArray,
  IsDateString,
  Min,
  ArrayMinSize,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateLiveExamDto {
  @ApiProperty({ description: 'Exam title' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ description: 'Exam description / guidelines' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Course UUID' })
  @IsString()
  @IsNotEmpty()
  courseId: string;

  @ApiProperty({ description: 'Subject UUID' })
  @IsString()
  @IsNotEmpty()
  subjectId: string;

  @ApiProperty({ description: 'Assigned Batch UUIDs', example: ['uuid1', 'uuid2'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  batchIds: string[];

  @ApiProperty({ description: 'Duration in minutes', default: 60 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  durationMinutes: number;

  @ApiPropertyOptional({ description: 'Passing marks', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  passingMarks?: number;

  @ApiPropertyOptional({ description: 'Enable negative marking', default: false })
  @IsOptional()
  @IsBoolean()
  negativeMarkingEnabled?: boolean;

  @ApiPropertyOptional({ description: 'Default negative marks deducted per wrong answer', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  defaultNegativeMarks?: number;

  @ApiProperty({ description: 'Start time (ISO 8601 string)' })
  @IsDateString()
  startAt: string;

  @ApiProperty({ description: 'End time (ISO 8601 string)' })
  @IsDateString()
  endAt: string;

  @ApiPropertyOptional({ description: 'Shuffle question order per attempt', default: false })
  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;

  @ApiPropertyOptional({ description: 'Shuffle option order per question attempt', default: false })
  @IsOptional()
  @IsBoolean()
  shuffleOptions?: boolean;

  @ApiPropertyOptional({ description: 'Allow question review & marking', default: true })
  @IsOptional()
  @IsBoolean()
  allowQuestionReview?: boolean;

  @ApiPropertyOptional({ description: 'Maximum allowed attempts per student', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  maxAttempts?: number;

  @ApiPropertyOptional({ description: 'Show score immediately upon submission', default: true })
  @IsOptional()
  @IsBoolean()
  showResultAfterSubmit?: boolean;

  @ApiPropertyOptional({ description: 'Show correct answers and explanations after exam window closes', default: true })
  @IsOptional()
  @IsBoolean()
  showCorrectAnswersAfterExam?: boolean;
}
