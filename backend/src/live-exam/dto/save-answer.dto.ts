import { IsString, IsNotEmpty, IsOptional, IsArray, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class SaveAnswerDto {
  @ApiProperty({ description: 'Question UUID' })
  @IsString()
  @IsNotEmpty()
  questionId: string;

  @ApiPropertyOptional({ description: 'Selected option IDs for single/multiple choice questions', example: ['opt_1'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedOptionIds?: string[];

  @ApiPropertyOptional({ description: 'Numerical answer value for numerical question type' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  numericalAnswer?: number;

  @ApiPropertyOptional({ description: 'Textual answer for short answer questions' })
  @IsOptional()
  @IsString()
  textAnswer?: string;

  @ApiPropertyOptional({ description: 'Flag whether to mark question for review', default: false })
  @IsOptional()
  markedForReview?: boolean;
}
