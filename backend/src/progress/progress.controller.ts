import { Controller, Get, Post, Patch, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { ProgressService } from './progress.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Learning Plans & Student Progress')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('progress')
export class ProgressController {
  constructor(private readonly service: ProgressService) {}

  @Get('learning-plans')
  @RequirePermissions('progress:read')
  async listPlans(@Req() req: any, @Query('studentId') studentId?: string) {
    return this.service.listLearningPlans(req.tenant.id, studentId, req.user);
  }

  @Post('learning-plans')
  @RequirePermissions('assignments:create')
  async createPlan(@Req() req: any, @Body() dto: any) {
    return this.service.createLearningPlan(req.tenant.id, dto);
  }

  @Patch('objectives/:id')
  @RequirePermissions('assignments:create')
  async updateObjective(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.updateObjective(id, dto);
  }

  @Get('reports')
  @RequirePermissions('progress:read')
  async listReports(@Req() req: any, @Query('studentId') studentId?: string) {
    return this.service.listReports(req.tenant.id, studentId, req.user);
  }

  @Post('reports/:studentId')
  @RequirePermissions('results:manage')
  async generateReport(@Req() req: any, @Param('studentId', ParseUUIDPipe) studentId: string, @Body() dto: any) {
    return this.service.generateProgressReport(req.tenant.id, studentId, dto, req.user.id);
  }
}
