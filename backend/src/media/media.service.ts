import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';
import { CreateMediaFileDto } from './dto/create-media-file.dto';
import * as path from 'path';
import * as crypto from 'crypto';

const ALLOWED_MIME_BY_EXT: Record<string, string[]> = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.gif': ['image/gif'],
  '.pdf': ['application/pdf'],
  '.mp4': ['video/mp4'],
  '.doc': ['application/msword'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
};

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  // ==========================================
  // TYPE & SIZE VALIDATION
  // ==========================================

  private validateFile(
    originalFilename: string,
    mimeType: string,
    fileSize: number,
  ) {
    const ext = path.extname(originalFilename).toLowerCase();
    const allowedMimes = ALLOWED_MIME_BY_EXT[ext];

    if (!allowedMimes) {
      throw new BadRequestException(
        `File extension "${ext}" is not supported.`,
      );
    }

    if (!mimeType || !allowedMimes.includes(mimeType.toLowerCase())) {
      throw new BadRequestException(
        `MIME type "${mimeType}" does not match file extension "${ext}".`,
      );
    }

    const maxLimit = 52428800; // 50MB
    if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > maxLimit) {
      throw new BadRequestException(
        'File size must be between 1 byte and 50MB.',
      );
    }
  }

  // ==========================================
  // SIGNED URLS & UPLOADS
  // ==========================================

  async generatePresignedUploadUrl(
    academyId: string,
    userId: string,
    dto: CreateMediaFileDto,
  ) {
    this.validateFile(dto.originalFilename, dto.mimeType, dto.fileSize);

    const uniqueId = crypto.randomUUID();
    const baseName = path.basename(dto.originalFilename);
    const sanitizedFilename = baseName.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storagePath = `${academyId}/media/${uniqueId}_${sanitizedFilename}`;
    const bucketName = process.env.STORAGE_BUCKET_NAME || 'study-materials';

    const uploadSpec = await this.storageService.createSignedUploadUrl(
      bucketName,
      storagePath,
    );

    if (!uploadSpec?.signedUrl) {
      throw new InternalServerErrorException(
        'Unable to generate signed upload URL from storage backend.',
      );
    }

    const media = await this.prisma.mediaFile.create({
      data: {
        academyId,
        filename: sanitizedFilename,
        originalFilename: baseName,
        mimeType: dto.mimeType.toLowerCase(),
        fileSize: BigInt(dto.fileSize),
        storagePath,
        bucketName,
        accessLevel: dto.accessLevel,
        uploadedBy: userId,
      },
    });

    return {
      id: media.id,
      uploadUrl: uploadSpec.signedUrl,
      token: uploadSpec.token,
      storagePath,
      bucketName,
      accessLevel: media.accessLevel,
    };
  }

  async generateSignedDownloadUrl(
    academyId: string,
    id: string,
    user: { id: string; role: string },
  ) {
    const media = await this.prisma.mediaFile.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!media) {
      throw new NotFoundException('Media asset profile not found.');
    }

    const isAdmin =
      user.role === 'SUPER_ADMIN' || user.role === 'ACADEMY_ADMIN';
    const isOwner = media.uploadedBy === user.id;

    // Enforce access control on private/restricted files
    if (
      media.accessLevel !== 'public' &&
      !isAdmin &&
      !isOwner
    ) {
      throw new ForbiddenException(
        'You do not have permission to access this private file.',
      );
    }

    const bucket =
      media.bucketName || process.env.STORAGE_BUCKET_NAME || 'study-materials';
    const signedUrl = await this.storageService.createSignedUrl(
      bucket,
      media.storagePath,
      900, // 15 minutes
    );

    if (!signedUrl) {
      throw new InternalServerErrorException(
        'Unable to generate signed download URL from storage backend.',
      );
    }

    return {
      id: media.id,
      downloadUrl: signedUrl,
      filename: media.originalFilename,
      mimeType: media.mimeType,
    };
  }

  async deleteFile(academyId: string, id: string) {
    const media = await this.prisma.mediaFile.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!media) {
      throw new NotFoundException('Media asset not found.');
    }

    const bucket =
      media.bucketName || process.env.STORAGE_BUCKET_NAME || 'study-materials';
    const storageDeleted = await this.storageService.deleteFile(
      bucket,
      media.storagePath,
    );

    // Soft delete metadata record in DB
    await this.prisma.mediaFile.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return { id, deleted: true, storageDeleted };
  }
}
