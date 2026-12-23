import { Controller, Get, Post, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { SponsorsService } from './sponsors.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Sponsors & Funding Programs')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller()
export class SponsorsController {
  constructor(private readonly service: SponsorsService) {}

  @Get('sponsors')
  @RequirePermissions('finance:manage')
  async listSponsors(@Req() req: any) {
    return this.service.listSponsors(req.tenant.id);
  }

  @Post('sponsors')
  @RequirePermissions('finance:manage')
  async createSponsor(@Req() req: any, @Body() dto: any) {
    return this.service.createSponsor(req.tenant.id, dto, req.user.id);
  }

  @Get('sponsorships')
  @RequirePermissions('finance:manage')
  async listPrograms(@Req() req: any) {
    return this.service.listPrograms(req.tenant.id);
  }

  @Post('sponsorships')
  @RequirePermissions('finance:manage')
  async createProgram(@Req() req: any, @Body() dto: any) {
    return this.service.createProgram(req.tenant.id, dto, req.user.id);
  }

  @Get('sponsorships/:id/utilization')
  @RequirePermissions('finance:manage')
  async utilization(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getProgramUtilization(req.tenant.id, id);
  }

  @Get('fund-receipts')
  @RequirePermissions('finance:manage')
  async listReceipts(@Req() req: any) {
    return this.service.listReceipts(req.tenant.id);
  }

  @Post('sponsorships/:id/receipts')
  @RequirePermissions('finance:manage')
  async recordReceipt(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.recordFundReceipt(req.tenant.id, id, dto, req.user.id);
  }

  @Post('fund-receipts/:id/verify')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'Verify sponsor receipt (maker-checker enforced)' })
  async verifyReceipt(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.verifyFundReceipt(req.tenant.id, id, req.user.id);
  }

  @Post('fund-receipts/:id/reject')
  @RequirePermissions('finance:manage')
  async rejectReceipt(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { reason?: string }) {
    return this.service.rejectFundReceipt(req.tenant.id, id, dto?.reason || '', req.user.id);
  }

  @Get('allocations')
  @RequirePermissions('finance:manage')
  async listAllocations(@Req() req: any, @Query('programId') programId?: string) {
    return this.service.listAllocations(req.tenant.id, programId);
  }

  @Post('sponsorships/:id/allocations')
  @RequirePermissions('finance:manage')
  async allocate(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.allocateToStudent(req.tenant.id, id, dto, req.user.id);
  }

  @Post('sponsorships/:id/bulk-allocations')
  @RequirePermissions('finance:manage')
  @ApiOperation({ summary: 'Idempotent bulk sponsor fund allocation across students' })
  async bulkAllocate(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.bulkAllocate(req.tenant.id, id, dto, req.user.id);
  }
}
