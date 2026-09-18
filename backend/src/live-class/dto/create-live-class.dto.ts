import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsIn,
} from 'class-validator';

export class CreateLiveClassDto {
  @ApiProperty({
    example: 'c1111111-1111-1111-1111-111111111111',
    description: 'Course UUID',
  })
  @IsUUID()
  @IsNotEmpty()
  courseId: string;

  @ApiProperty({
    example: 'b1111111-1111-1111-1111-111111111111',
    description: 'Batch UUID',
  })
  @IsUUID()
  @IsNotEmpty()
  batchId: string;

  @ApiProperty({
    example: 's1111111-1111-1111-1111-111111111111',
    description: 'Subject UUID',
  })
  @IsUUID()
  @IsNotEmpty()
  subjectId: string;

  @ApiProperty({
    example: 't1111111-1111-1111-1111-111111111111',
    description:
      'Teacher UUID (Optional for teacher role, mandatory for admin)',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  teacherId?: string;

  @ApiProperty({
    example: 'Introduction to Organic Chemistry',
    description: 'Title of the live class',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    example: 'Live interactive session covering alkane reactions.',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: '2026-09-20T10:00:00.000Z',
    description: 'Scheduled start timestamp (ISO 8601)',
  })
  @IsDateString()
  @IsNotEmpty()
  scheduledStartTime: string;

  @ApiProperty({
    example: '2026-09-20T11:00:00.000Z',
    description: 'Scheduled end timestamp (ISO 8601)',
    required: false,
  })
  @IsDateString()
  @IsOptional()
  scheduledEndTime?: string;

  @ApiProperty({
    example: 'in_app',
    description:
      'Meeting provider abstraction (in_app, zoom, meet, jitsi, 100ms)',
    required: false,
  })
  @IsString()
  @IsOptional()
  meetingProvider?: string;

  @ApiProperty({
    example: 'room-101-chem',
    description: 'Provider meeting/room ID',
    required: false,
  })
  @IsString()
  @IsOptional()
  meetingRoomId?: string;

  @ApiProperty({
    example: 'pass123',
    description: 'Meeting passcode if applicable',
    required: false,
  })
  @IsString()
  @IsOptional()
  meetingPassword?: string;

  @ApiProperty({
    example: 'https://meet.example.com/join/room-101-chem',
    description: 'Direct join URL for attendees',
    required: false,
  })
  @IsString()
  @IsOptional()
  joinUrl?: string;

  @ApiProperty({
    example: 'https://meet.example.com/host/room-101-chem',
    description: 'Host join URL for the teacher',
    required: false,
  })
  @IsString()
  @IsOptional()
  hostUrl?: string;
}
