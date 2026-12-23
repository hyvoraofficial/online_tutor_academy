import { Module } from '@nestjs/common';
import { CommunicationService } from './communication.service';
import { CommunicationHubService } from './communication-hub.service';
import { CommunicationController } from './communication.controller';

@Module({
  controllers: [CommunicationController],
  providers: [CommunicationService, CommunicationHubService],
  exports: [CommunicationService, CommunicationHubService],
})
export class CommunicationModule {}
