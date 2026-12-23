import { Controller, Get, Post, Query, Req, Sse, UseGuards } from '@nestjs/common';
import { Observable } from 'rxjs';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RealtimeService } from './realtime.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Real-Time Outbox & SSE')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('events')
export class RealtimeController {
  constructor(private readonly service: RealtimeService) {}

  @Sse('stream')
  @ApiOperation({ summary: 'Authenticated user-scoped SSE stream of transactional outbox events' })
  stream(@Req() req: any): Observable<{ id?: string; type?: string; data: any }> {
    return this.service.subscribeForUser(req.tenant.id, req.user.id, req.user.role);
  }

  @Get('recent')
  async recent(@Req() req: any, @Query('limit') limit?: string) {
    return this.service.getRecentEventsForUser(
      req.tenant.id,
      req.user.id,
      req.user.role,
      Number(limit) || 30,
    );
  }

  @Get('outbox-stats')
  @RequirePermissions('finance:manage')
  async stats(@Req() req: any) {
    return this.service.getOutboxStats(req.tenant.id);
  }

  @Post('dispatch')
  @RequirePermissions('finance:manage')
  async dispatchNow() {
    await this.service.dispatchPendingEvents();
    return { dispatched: true };
  }
}
