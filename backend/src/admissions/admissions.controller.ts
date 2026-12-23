import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { AdmissionsService } from './admissions.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Admissions')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('admissions')
export class AdmissionsController {
  constructor(private readonly admissionsService: AdmissionsService) {}

  @Get()
  @RequirePermissions('admissions:read')
  async list(@Req() req: any, @Query('status') status?: string, @Query('search') search?: string) {
    return this.admissionsService.list(req.tenant.id, status, search);
  }

  @Post()
  @RequirePermissions('admissions:manage')
  @ApiOperation({ summary: 'Create a student admission application' })
  async create(@Req() req: any, @Body() dto: any) {
    return this.admissionsService.createApplication(req.tenant.id, dto, req.user.id);
  }

  @Patch(':id/status')
  @RequirePermissions('admissions:manage')
  async updateStatus(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { status: string; note?: string }) {
    return this.admissionsService.updateStatus(req.tenant.id, id, dto, req.user.id);
  }

  @Post(':id/convert')
  @RequirePermissions('admissions:manage')
  @ApiOperation({ summary: 'Convert approved admission into Student + Parent + Link without duplicates' })
  async convert(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.admissionsService.convertToStudent(req.tenant.id, id, req.user.id);
  }
}
