import { IsString, IsNotEmpty, IsOptional, IsNumber, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class AddQuestionToExamDto {
  @ApiProperty({ description: 'Question UUID from Question Bank' })
  @IsString()
  @IsNotEmpty()
  questionId: string;

  @ApiPropertyOptional({ description: 'Display order in exam', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  questionOrder?: number;

  @ApiPropertyOptional({ description: 'Override marks for this question in this exam' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  marksOverride?: number;

  @ApiPropertyOptional({ description: 'Override negative marks for this question in this exam' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  negativeMarksOverride?: number;

  @ApiPropertyOptional({ description: 'Section name (e.g. Section A, Quantitative Aptitude)' })
  @IsOptional()
  @IsString()
  section?: string;
}
