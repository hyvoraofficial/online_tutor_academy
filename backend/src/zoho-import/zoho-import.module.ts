import { Module } from '@nestjs/common';
import { ZohoImportService } from './zoho-import.service';
import { ZohoImportController } from './zoho-import.controller';

@Module({
  controllers: [ZohoImportController],
  providers: [ZohoImportService],
  exports: [ZohoImportService],
})
export class ZohoImportModule {}
