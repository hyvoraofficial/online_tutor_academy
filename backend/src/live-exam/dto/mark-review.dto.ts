import { IsString, IsNotEmpty, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class MarkReviewDto {
  @ApiProperty({ description: 'Question UUID' })
  @IsString()
  @IsNotEmpty()
  questionId: string;

  @ApiProperty({ description: 'Set true to mark for review, false to unmark' })
  @IsBoolean()
  markedForReview: boolean;
}
