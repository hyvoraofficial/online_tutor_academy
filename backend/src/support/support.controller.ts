import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { SupportService } from './support.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Customer Support')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('support-tickets')
export class SupportController {
  constructor(private readonly service: SupportService) {}

  @Get()
  @RequirePermissions('support:read')
  async list(@Req() req: any, @Query('status') status?: string) {
    return this.service.listTickets(req.tenant.id, req.user, status);
  }

  @Post()
  @RequirePermissions('support:create')
  async create(@Req() req: any, @Body() dto: any) {
    return this.service.createTicket(req.tenant.id, req.user.id, dto);
  }

  @Post(':id/messages')
  @RequirePermissions('support:read')
  async reply(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { body: string; isInternal?: boolean }) {
    return this.service.addMessage(req.tenant.id, id, dto.body, Boolean(dto.isInternal), req.user);
  }

  @Patch(':id/status')
  @RequirePermissions('settings:read')
  async updateStatus(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { status: string }) {
    return this.service.updateStatus(req.tenant.id, id, dto.status, req.user.id);
  }
}
