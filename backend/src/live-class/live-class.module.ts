import { Module } from '@nestjs/common';
import { LiveClassController } from './live-class.controller';
import { LiveClassService } from './live-class.service';
import { PrismaModule } from '../prisma/prisma.module';
import { JitsiVideoProvider } from './providers/jitsi-video.provider';
import { LIVE_CLASS_VIDEO_PROVIDER } from './providers/live-class-video-provider.interface';

@Module({
  imports: [PrismaModule],
  controllers: [LiveClassController],
  providers: [
    LiveClassService,
    JitsiVideoProvider,
    {
      provide: LIVE_CLASS_VIDEO_PROVIDER,
      useExisting: JitsiVideoProvider,
    },
  ],
  exports: [LiveClassService, LIVE_CLASS_VIDEO_PROVIDER],
})
export class LiveClassModule {}
