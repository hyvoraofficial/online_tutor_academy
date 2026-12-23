import { Controller, Get, Post, Delete, Param, Query, Body, Req, UseGuards, ParseUUIDPipe, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { ParentsService } from './parents.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Guardians & Parent Contacts (Admin-Managed)')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('parents')
export class ParentsController {
  constructor(private readonly parentsService: ParentsService) {}

  @Get('student/me')
  @ApiOperation({ summary: 'Student portal: read-only guardian contact records for current student' })
  async myGuardians(@Req() req: any) {
    if (req.user.role !== 'STUDENT') {
      throw new ForbiddenException('Only students may access their own guardian contact summary.');
    }
    return this.parentsService.getGuardiansForStudentUser(req.tenant.id, req.user.id);
  }

  @Get('me/children')
  @ApiOperation({ summary: 'Retired endpoint — standalone Parent portal removed' })
  async myChildren() {
    throw new ForbiddenException('Standalone Parent portal has been retired. Guardian records are managed by administration.');
  }

  @Get('me/children/:studentId/dashboard')
  @ApiOperation({ summary: 'Retired endpoint — standalone Parent portal removed' })
  async childDashboard() {
    throw new ForbiddenException('Standalone Parent portal has been retired. Guardian records are managed by administration.');
  }

  @Get()
  @RequirePermissions('students:read')
  async list(@Req() req: any, @Query('search') search?: string) {
    return this.parentsService.listParents(req.tenant.id, search);
  }

  @Post('links')
  @RequirePermissions('students:update')
  async link(@Req() req: any, @Body() dto: any) {
    return this.parentsService.linkChild(req.tenant.id, dto, req.user.id);
  }

  @Delete('links/:linkId')
  @RequirePermissions('students:update')
  async revoke(@Req() req: any, @Param('linkId', ParseUUIDPipe) linkId: string) {
    return this.parentsService.revokeLink(req.tenant.id, linkId);
  }
}
