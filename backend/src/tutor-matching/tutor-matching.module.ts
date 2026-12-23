import { Module } from '@nestjs/common';
import { TutorMatchingController } from './tutor-matching.controller';
import { TutorMatchingService } from './tutor-matching.service';

@Module({
  controllers: [TutorMatchingController],
  providers: [TutorMatchingService],
  exports: [TutorMatchingService],
})
export class TutorMatchingModule {}
