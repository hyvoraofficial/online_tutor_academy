import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { SchedulingService } from './scheduling.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Scheduling & Tutoring Sessions')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('sessions')
export class SchedulingController {
  constructor(private readonly service: SchedulingService) {}

  @Get('calendar')
  @RequirePermissions('sessions:read')
  @ApiOperation({ summary: 'Timezone-aware calendar across Admin/Tutor/Student/Parent' })
  async calendar(@Req() req: any, @Query() query: any) {
    return this.service.listCalendar(req.tenant.id, query, req.user);
  }

  @Post()
  @RequirePermissions('live-classes:create')
  async create(@Req() req: any, @Body() dto: any) {
    return this.service.createSession(req.tenant.id, dto);
  }

  @Post('recurring')
  @RequirePermissions('live-classes:create')
  @ApiOperation({ summary: 'Create DST-safe IANA recurring tutoring schedule' })
  async createRecurring(@Req() req: any, @Body() dto: any) {
    return this.service.createRecurringSchedule(req.tenant.id, dto);
  }

  @Post(':id/complete')
  @RequirePermissions('live-classes:update')
  @ApiOperation({ summary: 'CRITICAL: Atomic idempotent session completion → credits + tutor earnings + notes' })
  async complete(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.completeSession(req.tenant.id, id, dto, req.user);
  }

  @Get('reschedule-requests')
  @RequirePermissions('sessions:read')
  async listReschedule(@Req() req: any) {
    return this.service.listRescheduleRequests(req.tenant.id);
  }

  @Post(':id/reschedule')
  @RequirePermissions('sessions:read')
  async requestReschedule(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.requestReschedule(req.tenant.id, id, dto, req.user.id);
  }

  @Patch('reschedule-requests/:reqId/review')
  @RequirePermissions('live-classes:manage')
  async reviewReschedule(@Req() req: any, @Param('reqId', ParseUUIDPipe) reqId: string, @Body() dto: { approve: boolean }) {
    return this.service.reviewReschedule(req.tenant.id, reqId, Boolean(dto.approve), req.user.id);
  }
}
