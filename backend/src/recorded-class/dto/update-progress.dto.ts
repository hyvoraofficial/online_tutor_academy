import { IsInt, Min, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProgressDto {
  @ApiProperty({ description: 'Current playback position in seconds' })
  @IsInt()
  @Min(0)
  lastPositionSeconds: number;

  @ApiProperty({ description: 'Total watched seconds during this session/cumulative' })
  @IsInt()
  @Min(0)
  watchedSeconds: number;

  @ApiPropertyOptional({ description: 'Force mark completed if finished' })
  @IsBoolean()
  @IsOptional()
  completed?: boolean;
}
