import { PartialType } from '@nestjs/swagger';
import { CreateLiveExamDto } from './create-live-exam.dto';

export class UpdateLiveExamDto extends PartialType(CreateLiveExamDto) {}
