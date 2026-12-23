import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { AutomationService } from './automation.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Administrative Automation')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('automation')
export class AutomationController {
  constructor(private readonly service: AutomationService) {}

  @Get('rules')
  @RequirePermissions('settings:read')
  async listRules(@Req() req: any) {
    return this.service.listRules(req.tenant.id);
  }

  @Post('rules')
  @RequirePermissions('settings:update')
  async createRule(@Req() req: any, @Body() dto: any) {
    return this.service.createRule(req.tenant.id, dto);
  }

  @Patch('rules/:id/toggle')
  @RequirePermissions('settings:update')
  async toggleRule(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { isEnabled: boolean }) {
    return this.service.toggleRule(req.tenant.id, id, Boolean(dto.isEnabled));
  }

  @Post('rules/:id/run')
  @RequirePermissions('settings:update')
  async runRule(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { windowKey?: string }) {
    return this.service.runRule(req.tenant.id, id, dto?.windowKey);
  }

  @Get('tasks')
  @RequirePermissions('settings:read')
  async listTasks(@Req() req: any, @Query('status') status?: string) {
    return this.service.listTasks(req.tenant.id, status);
  }

  @Patch('tasks/:id/complete')
  @RequirePermissions('settings:read')
  async completeTask(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.completeTask(req.tenant.id, id);
  }

  @Get('executions')
  @RequirePermissions('settings:read')
  async executions(@Req() req: any) {
    return this.service.listExecutions(req.tenant.id);
  }
}
