import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { CompensationService } from './compensation.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Tutor Compensation & Payroll')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('compensation')
export class CompensationController {
  constructor(private readonly service: CompensationService) {}

  @Get('rates')
  @RequirePermissions('finance:manage')
  async listRates(@Req() req: any, @Query('teacherId') teacherId?: string) {
    return this.service.listRates(req.tenant.id, teacherId);
  }

  @Post('rates')
  @RequirePermissions('finance:manage')
  async createRate(@Req() req: any, @Body() dto: any) {
    return this.service.createRate(req.tenant.id, dto, req.user.id);
  }

  @Get('earnings')
  @RequirePermissions('teachers:read')
  @ApiOperation({ summary: 'List tutor earnings (tutors restricted strictly to own records)' })
  async listEarnings(@Req() req: any, @Query('teacherId') teacherId?: string, @Query('status') status?: string) {
    return this.service.listEarnings(req.tenant.id, { teacherId, status }, req.user);
  }

  @Get('payroll')
  @RequirePermissions('finance:manage')
  async listPayroll(@Req() req: any) {
    return this.service.listPayrollRuns(req.tenant.id);
  }

  @Post('payroll/draft')
  @RequirePermissions('finance:manage')
  async draftPayroll(@Req() req: any, @Body() dto: { periodStart: string; periodEnd: string; currency: string }) {
    return this.service.createPayrollDraft(req.tenant.id, dto);
  }

  @Patch('payroll/:id/status')
  @RequirePermissions('finance:manage')
  async advancePayroll(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.advancePayrollStatus(req.tenant.id, id, dto, req.user.id);
  }
}
