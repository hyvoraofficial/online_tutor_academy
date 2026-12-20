import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class ResolveContactDto {
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  notes?: string;
}

export class CreateGalleryAlbumDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsString()
  @MaxLength(2000)
  @IsOptional()
  description?: string;

  @IsUUID()
  @IsOptional()
  coverImageId?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;
}

export class UpdateGalleryAlbumDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @IsOptional()
  title?: string;

  @IsString()
  @MaxLength(2000)
  @IsOptional()
  description?: string;

  @IsUUID()
  @IsOptional()
  coverImageId?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;
}
