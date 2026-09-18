import { IsString, IsNotEmpty, IsIn, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateUploadUrlDto {
  @ApiProperty({ description: 'Target file name (e.g. video.mp4, notes.pdf)' })
  @IsString()
  @IsNotEmpty()
  filename: string;

  @ApiProperty({
    description: 'File purpose',
    enum: ['video', 'thumbnail', 'resource'],
    default: 'video',
  })
  @IsString()
  @IsIn(['video', 'thumbnail', 'resource'])
  purpose: 'video' | 'thumbnail' | 'resource';

  @ApiPropertyOptional({ description: 'MIME type of the file' })
  @IsString()
  @IsOptional()
  contentType?: string;
}
