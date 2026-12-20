import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    example: 'refresh-token-uuid-or-string',
    description: 'Optional refresh token (falls back to HttpOnly session cookie)',
    required: false,
  })
  @IsString()
  @IsOptional()
  refreshToken?: string;
}
