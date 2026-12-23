import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { DemosService } from './demos.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Consultations & Demo Bookings')
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@Controller('demos')
export class DemosController {
  constructor(private readonly demosService: DemosService) {}

  @Post('public/request')
  @UseGuards(TenantGuard)
  @ApiOperation({ summary: 'Public 15-min consultation or demo class booking request' })
  async publicRequest(@Req() req: any, @Body() dto: any) {
    return this.demosService.createDemo(req.tenant.id, dto);
  }

  @Get('analytics')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('demos:read')
  async analytics(@Req() req: any) {
    return this.demosService.getAnalytics(req.tenant.id);
  }

  @Get('consultations')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('demos:read')
  async listConsultations(@Req() req: any, @Query('tz') tz?: string) {
    return this.demosService.listConsultations(req.tenant.id, tz || 'UTC');
  }

  @Post('consultations')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('demos:create')
  async createConsultation(@Req() req: any, @Body() dto: any) {
    return this.demosService.createConsultation(req.tenant.id, dto);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('demos:read')
  async list(@Req() req: any, @Query('status') status?: string, @Query('tutorId') tutorId?: string, @Query('tz') tz?: string) {
    const scopedTutorId = req.user.role === 'TEACHER' ? tutorId : tutorId;
    return this.demosService.listDemos(req.tenant.id, { status, tutorId: scopedTutorId, viewerTz: tz });
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('demos:create')
  async create(@Req() req: any, @Body() dto: any) {
    return this.demosService.createDemo(req.tenant.id, dto);
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('demos:manage')
  async updateStatus(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.demosService.updateDemoStatus(req.tenant.id, id, dto);
  }

  @Post(':id/feedback')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('demos:read')
  async feedback(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.demosService.addFeedback(req.tenant.id, id, dto, req.user);
  }

  @Post(':id/convert-to-admission')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('admissions:manage')
  async convert(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.demosService.convertToAdmission(req.tenant.id, id, req.user.id);
  }
}
