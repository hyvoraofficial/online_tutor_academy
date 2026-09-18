import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, IsIn } from 'class-validator';

export class QueryLiveClassDto {
  @ApiProperty({ required: false, description: 'Filter by Course UUID' })
  @IsUUID()
  @IsOptional()
  courseId?: string;

  @ApiProperty({ required: false, description: 'Filter by Batch UUID' })
  @IsUUID()
  @IsOptional()
  batchId?: string;

  @ApiProperty({ required: false, description: 'Filter by Subject UUID' })
  @IsUUID()
  @IsOptional()
  subjectId?: string;

  @ApiProperty({ required: false, description: 'Filter by Teacher UUID' })
  @IsUUID()
  @IsOptional()
  teacherId?: string;

  @ApiProperty({
    required: false,
    description: 'Filter by status (scheduled, live, completed, cancelled)',
  })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiProperty({
    required: false,
    description: 'Filter by specific date (YYYY-MM-DD)',
  })
  @IsString()
  @IsOptional()
  date?: string;

  @ApiProperty({
    required: false,
    description: 'Search by title or description keyword',
  })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiProperty({
    required: false,
    description: 'Quick time-based filter (all, upcoming, today, live, past)',
    example: 'upcoming',
  })
  @IsString()
  @IsOptional()
  timeFilter?: 'all' | 'upcoming' | 'today' | 'live' | 'past';

  @ApiProperty({ required: false, default: 1 })
  @IsOptional()
  page?: string | number;

  @ApiProperty({ required: false, default: 50 })
  @IsOptional()
  limit?: string | number;
}
