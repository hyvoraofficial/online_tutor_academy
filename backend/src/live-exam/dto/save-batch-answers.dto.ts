import { IsArray, ValidateNested, ArrayMaxSize, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { SaveAnswerDto } from './save-answer.dto';

export class SaveBatchAnswersDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one answer must be provided in batch.' })
  @ArrayMaxSize(100, { message: 'Batch size cannot exceed 100 answers at once.' })
  @ValidateNested({ each: true })
  @Type(() => SaveAnswerDto)
  answers!: SaveAnswerDto[];
}
