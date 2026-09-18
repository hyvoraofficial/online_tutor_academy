import { PartialType } from '@nestjs/swagger';
import { CreateRecordedClassDto } from './create-recorded-class.dto';

export class UpdateRecordedClassDto extends PartialType(CreateRecordedClassDto) {}
