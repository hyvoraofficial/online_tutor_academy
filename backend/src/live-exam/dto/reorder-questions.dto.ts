import { IsArray, ValidateNested, IsString, IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class QuestionOrderItem {
  @ApiProperty({ description: 'Question UUID' })
  @IsString()
  questionId: string;

  @ApiProperty({ description: 'New order position' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  order: number;
}

export class ReorderQuestionsDto {
  @ApiProperty({ type: [QuestionOrderItem] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuestionOrderItem)
  orders: QuestionOrderItem[];
}
