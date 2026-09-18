import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class TabSwitchDto {
  @ApiPropertyOptional({ description: 'Optional metadata or event timestamp' })
  @IsOptional()
  @IsString()
  reason?: string;
}
