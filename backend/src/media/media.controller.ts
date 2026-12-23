import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { MediaService } from './media.service';
import { StorageService } from './storage.service';
import { CreateMediaFileDto } from './dto/create-media-file.dto';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Centralized Media Storage & Presigning')
@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly storageService: StorageService,
  ) {}

  @Get('local-file')
  @ApiOperation({ summary: 'HMAC-signed persistent local file download (non-production fallback only)' })
  async downloadLocalFile(
    @Query('bucket') bucket: string,
    @Query('path') storagePath: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    if (!this.storageService.isLocalFallbackAllowed()) {
      throw new ForbiddenException('Local storage fallback is disabled in production.');
    }
    const expMs = Number(exp);
    if (!this.storageService.verifyLocalToken(bucket, storagePath, expMs, sig)) {
      throw new ForbiddenException('Invalid or expired signed file URL.');
    }
    const buf = this.storageService.readLocalFile(bucket, storagePath);
    if (!buf) {
      throw new NotFoundException('Stored file not found.');
    }
    const safeName = (storagePath.split('/').pop() || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buf);
  }

  @Post('upload/presign')
  @ApiBearerAuth()
  @ApiHeader({
    name: 'X-Academy-Subdomain',
    description: 'Academy subdomain tenant descriptor (e.g. demo)',
    required: true,
  })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('materials:create')
  @ApiOperation({
    summary:
      'Generate pre-signed upload URL parameters for direct Supabase/S3 transfers',
  })
  async generatePresignedUploadUrl(
    @Req() req: any,
    @Body() dto: CreateMediaFileDto,
  ) {
    const data = await this.mediaService.generatePresignedUploadUrl(
      req.tenant.id,
      req.user.id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Presigned upload parameters generated successfully.',
    };
  }

  @Get(':id/download')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @ApiOperation({
    summary: 'Generate transient signed download URL for secure asset reads',
  })
  @ApiParam({ name: 'id', description: 'Media File UUID' })
  async generateSignedDownloadUrl(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.mediaService.generateSignedDownloadUrl(
      req.tenant.id,
      id,
      req.user,
    );
    return {
      success: true,
      data,
      message: 'Transient download link resolved successfully.',
    };
  }

  @Delete(':id')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('media:delete')
  @ApiOperation({
    summary:
      'Delete file metadata and storage backends references (Staff only)',
  })
  @ApiParam({ name: 'id', description: 'Media File UUID' })
  async deleteFile(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.mediaService.deleteFile(req.tenant.id, id);
    return {
      success: true,
      data,
      message: 'Media asset deleted successfully.',
    };
  }
}
