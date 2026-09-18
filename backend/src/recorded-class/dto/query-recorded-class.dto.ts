import { IsOptional, IsString, IsUUID, IsIn, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryRecordedClassDto {
  @ApiPropertyOptional({ description: 'Filter by Course UUID' })
  @IsUUID()
  @IsOptional()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Filter by Batch UUID' })
  @IsUUID()
  @IsOptional()
  batchId?: string;

  @ApiPropertyOptional({ description: 'Filter by Subject UUID' })
  @IsUUID()
  @IsOptional()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Filter by Teacher UUID' })
  @IsUUID()
  @IsOptional()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Filter by associated Live Class UUID' })
  @IsUUID()
  @IsOptional()
  liveClassId?: string;

  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: ['draft', 'processing', 'ready', 'published', 'unpublished', 'archived', 'all'],
  })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Search title, description, chapter, topic' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ description: 'Chapter filter' })
  @IsString()
  @IsOptional()
  chapter?: string;

  @ApiPropertyOptional({ description: 'Page number', default: 1 })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Page size limit', default: 20 })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  @IsOptional()
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Student view filter',
    enum: ['all', 'recent', 'continue_watching', 'completed'],
  })
  @IsString()
  @IsOptional()
  view?: 'all' | 'recent' | 'continue_watching' | 'completed';
}
