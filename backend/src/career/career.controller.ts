import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { CareerService } from './career.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Hiring Partners & Career Centre')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('career')
export class CareerController {
  constructor(private readonly service: CareerService) {}

  @Get('partners')
  @RequirePermissions('courses:create')
  async partners(@Req() req: any) {
    return this.service.listPartners(req.tenant.id);
  }

  @Post('partners')
  @RequirePermissions('courses:create')
  async createPartner(@Req() req: any, @Body() dto: any) {
    return this.service.createPartner(req.tenant.id, dto, req.user.id);
  }

  @Get('opportunities')
  async opportunities(@Req() req: any, @Query('status') status?: string, @Query('type') type?: string) {
    return this.service.listOpportunities(req.tenant.id, status, type);
  }

  @Post('opportunities')
  @RequirePermissions('courses:create')
  async createOpportunity(@Req() req: any, @Body() dto: any) {
    return this.service.createOpportunity(req.tenant.id, dto, req.user.id);
  }

  @Get('me/opportunities')
  async myMatched(@Req() req: any) {
    return this.service.listMatchedOpportunitiesForStudent(req.tenant.id, req.user.id);
  }

  @Post('opportunities/:id/apply')
  async apply(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { resumeShared?: boolean; resumeUrl?: string; portfolioUrl?: string; coverNote?: string },
  ) {
    return this.service.apply(req.tenant.id, id, req.user.id, dto);
  }

  @Get('applications')
  @RequirePermissions('courses:create')
  async applications(@Req() req: any, @Query('opportunityId') opportunityId?: string) {
    return this.service.listApplications(req.tenant.id, opportunityId);
  }

  @Patch('applications/:id/status')
  @RequirePermissions('courses:create')
  async updateAppStatus(
    @Req() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { status: string; interviewAt?: string; feedback?: string },
  ) {
    return this.service.updateApplicationStatus(req.tenant.id, id, dto, req.user.id);
  }

  @Get('analytics')
  @RequirePermissions('courses:create')
  async analytics(@Req() req: any) {
    return this.service.getPlacementAnalytics(req.tenant.id);
  }
}
