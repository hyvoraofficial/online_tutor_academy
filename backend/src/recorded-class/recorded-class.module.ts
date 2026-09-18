import { Module } from '@nestjs/common';
import { RecordedClassController } from './recorded-class.controller';
import { RecordedClassService } from './recorded-class.service';
import { DefaultRecordingProvider } from './providers/default-recording.provider';
import { MediaModule } from '../media/media.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, MediaModule],
  controllers: [RecordedClassController],
  providers: [RecordedClassService, DefaultRecordingProvider],
  exports: [RecordedClassService],
})
export class RecordedClassModule {}
