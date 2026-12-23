import { Controller, Get, Post, Patch, Put, Param, Query, Body, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { TutorMatchingService } from './tutor-matching.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Tutor Matching & Allocation')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('tutor-allocations')
export class TutorMatchingController {
  constructor(private readonly service: TutorMatchingService) {}

  @Get('recommendations')
  @RequirePermissions('teachers:read')
  @ApiOperation({ summary: 'Deterministic explainable rule-based tutor matching' })
  async recommend(@Req() req: any, @Query() query: any) {
    return this.service.recommendTutors(req.tenant.id, query);
  }

  @Get()
  @RequirePermissions('teachers:read')
  async list(@Req() req: any, @Query('studentId') studentId?: string, @Query('teacherId') teacherId?: string) {
    return this.service.listAllocations(req.tenant.id, studentId, teacherId);
  }

  @Post()
  @RequirePermissions('teachers:manage')
  async assign(@Req() req: any, @Body() dto: any) {
    return this.service.assignTutor(req.tenant.id, dto, req.user.id);
  }

  @Patch(':id/reassign')
  @RequirePermissions('teachers:manage')
  async reassign(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.reassignTutor(req.tenant.id, id, dto, req.user.id);
  }

  @Get('availability/:teacherId')
  @RequirePermissions('teachers:read')
  async getAvailability(@Req() req: any, @Param('teacherId', ParseUUIDPipe) teacherId: string) {
    return this.service.getAvailability(req.tenant.id, teacherId);
  }

  @Put('availability/:teacherId')
  @RequirePermissions('teachers:read')
  async setAvailability(@Req() req: any, @Param('teacherId', ParseUUIDPipe) teacherId: string, @Body() body: { slots: any[] }) {
    if (req.user.role === 'TEACHER') {
      await this.service.assertTeacherOwnsId(req.tenant.id, req.user.id, teacherId);
    }
    return this.service.setAvailability(req.tenant.id, teacherId, body.slots || []);
  }

  @Patch('verify/:teacherId')
  @RequirePermissions('teachers:manage')
  async verify(@Req() req: any, @Param('teacherId', ParseUUIDPipe) teacherId: string, @Body() dto: any) {
    return this.service.verifyTutor(req.tenant.id, teacherId, dto, req.user.id);
  }
}
