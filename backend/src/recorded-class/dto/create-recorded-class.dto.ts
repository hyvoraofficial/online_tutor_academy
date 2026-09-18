import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsInt,
  Min,
  IsIn,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRecordedResourceDto {
  @ApiProperty({ description: 'Resource title (e.g. Lecture Notes PDF)' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: 'Resource type', enum: ['pdf', 'notes', 'link'] })
  @IsString()
  @IsIn(['pdf', 'notes', 'link'])
  resourceType: string;

  @ApiPropertyOptional({ description: 'URL if external or direct storage link' })
  @IsString()
  @IsOptional()
  url?: string;

  @ApiPropertyOptional({ description: 'MediaFile UUID if managed in media files' })
  @IsUUID()
  @IsOptional()
  mediaFileId?: string;
}

export class CreateRecordedClassDto {
  @ApiProperty({ description: 'Course UUID' })
  @IsUUID()
  @IsNotEmpty()
  courseId: string;

  @ApiProperty({ description: 'Batch UUID' })
  @IsUUID()
  @IsNotEmpty()
  batchId: string;

  @ApiProperty({ description: 'Subject UUID' })
  @IsUUID()
  @IsNotEmpty()
  subjectId: string;

  @ApiPropertyOptional({ description: 'Teacher UUID (defaults to authenticated teacher)' })
  @IsUUID()
  @IsOptional()
  teacherId?: string;

  @ApiPropertyOptional({ description: 'Live Class UUID if converted from live session' })
  @IsUUID()
  @IsOptional()
  liveClassId?: string;

  @ApiProperty({ description: 'Lecture title' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ description: 'Lecture description / notes overview' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: 'Chapter name or number' })
  @IsString()
  @IsOptional()
  chapter?: string;

  @ApiPropertyOptional({ description: 'Topic covered in this class' })
  @IsString()
  @IsOptional()
  topic?: string;

  @ApiPropertyOptional({
    description: 'Video source type',
    enum: ['upload', 'live_class', 'external', 'storage'],
    default: 'upload',
  })
  @IsString()
  @IsOptional()
  @IsIn(['upload', 'live_class', 'external', 'storage'])
  videoSource?: string;

  @ApiPropertyOptional({ description: 'External video URL (YouTube, Vimeo, HLS stream, etc.)' })
  @IsString()
  @IsOptional()
  videoUrl?: string;

  @ApiPropertyOptional({ description: 'Storage path in storage bucket' })
  @IsString()
  @IsOptional()
  storagePath?: string;

  @ApiPropertyOptional({ description: 'MediaFile UUID for video' })
  @IsUUID()
  @IsOptional()
  mediaFileId?: string;

  @ApiPropertyOptional({ description: 'Thumbnail URL' })
  @IsString()
  @IsOptional()
  thumbnailUrl?: string;

  @ApiPropertyOptional({ description: 'Thumbnail MediaFile UUID' })
  @IsUUID()
  @IsOptional()
  thumbnailId?: string;

  @ApiPropertyOptional({ description: 'Duration in seconds', default: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  durationSeconds?: number;

  @ApiPropertyOptional({
    description: 'Initial status',
    enum: ['draft', 'processing', 'ready', 'published', 'unpublished', 'archived'],
    default: 'draft',
  })
  @IsString()
  @IsOptional()
  @IsIn(['draft', 'processing', 'ready', 'published', 'unpublished', 'archived'])
  status?: string;

  @ApiPropertyOptional({
    description: 'Attached resources/notes',
    type: [CreateRecordedResourceDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateRecordedResourceDto)
  @IsOptional()
  resources?: CreateRecordedResourceDto[];
}
