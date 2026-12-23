import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZohoImportService } from './zoho-import.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Zoho Migration Import Readiness')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('zoho-import')
export class ZohoImportController {
  constructor(private readonly service: ZohoImportService) {}

  @Get('jobs')
  @RequirePermissions('finance:manage')
  async jobs(@Req() req: any) {
    return this.service.listJobs(req.tenant.id);
  }

  @Post('dry-run')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'Validate & preview Zoho CSV export (non-destructive dry-run)' })
  async dryRun(
    @Req() req: any,
    @Body() dto: { category: string; fileName?: string; csvContent: string },
  ) {
    return this.service.dryRunImport(req.tenant.id, dto, req.user.id);
  }
}
