import { Controller, Get, Post, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CertificationService } from './certification.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Certifications & Skill Credentials')
@Controller('certificates')
export class CertificationController {
  constructor(private readonly service: CertificationService) {}

  @Get('verify/:code')
  @ApiOperation({ summary: 'Public minimal certificate verification (zero PII/wallet exposure)' })
  async verify(@Param('code') code: string) {
    return this.service.verifyPublic(code);
  }

  @Get('templates')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('courses:read')
  async templates(@Req() req: any) {
    return this.service.listTemplates(req.tenant.id);
  }

  @Post('templates')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('courses:create')
  async createTemplate(@Req() req: any, @Body() dto: any) {
    return this.service.createTemplate(req.tenant.id, dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  async myCertificates(@Req() req: any) {
    return this.service.listMyCertificates(req.tenant.id, req.user.id);
  }

  @Get()
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('courses:create')
  async list(@Req() req: any, @Query('studentId') studentId?: string) {
    return this.service.listCertificates(req.tenant.id, studentId);
  }

  @Post('issue')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('courses:create')
  async issue(@Req() req: any, @Body() dto: any) {
    return this.service.issueCertificate(req.tenant.id, dto, req.user.id);
  }

  @Post(':id/revoke')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('courses:create')
  async revoke(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { reason?: string }) {
    return this.service.revokeCertificate(req.tenant.id, id, dto?.reason || '', req.user.id);
  }
}
