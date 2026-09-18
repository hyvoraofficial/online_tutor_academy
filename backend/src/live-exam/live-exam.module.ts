import { Module } from '@nestjs/common';
import { LiveExamService } from './live-exam.service';
import { LiveExamController } from './live-exam.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [LiveExamController],
  providers: [LiveExamService],
  exports: [LiveExamService],
})
export class LiveExamModule {}
