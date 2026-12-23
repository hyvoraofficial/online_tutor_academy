import { Module } from '@nestjs/common';
import { AdmissionsModule } from '../admissions/admissions.module';
import { DemosController } from './demos.controller';
import { DemosService } from './demos.service';

@Module({
  imports: [AdmissionsModule],
  controllers: [DemosController],
  providers: [DemosService],
  exports: [DemosService],
})
export class DemosModule {}
