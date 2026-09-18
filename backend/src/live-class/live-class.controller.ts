import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LiveClassService } from './live-class.service';
import { CreateLiveClassDto } from './dto/create-live-class.dto';
import { UpdateLiveClassDto } from './dto/update-live-class.dto';
import { QueryLiveClassDto } from './dto/query-live-class.dto';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Live Classes')
@ApiBearerAuth()
@ApiHeader({
  name: 'X-Academy-Subdomain',
  description: 'Academy subdomain tenant descriptor (e.g. demo)',
  required: true,
})
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('live-classes')
export class LiveClassController {
  constructor(private readonly liveClassService: LiveClassService) {}

  // ==========================================
  // CREATE LIVE CLASS
  // ==========================================
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('live-classes:create')
  @ApiOperation({ summary: 'Schedule a new Live Class (Teacher or Admin)' })
  async create(@Req() req: any, @Body() dto: CreateLiveClassDto) {
    const data = await this.liveClassService.create(
      req.tenant.id,
      req.user,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Live class scheduled successfully.',
    };
  }

  // ==========================================
  // LIST LIVE CLASSES
  // ==========================================
  @Get()
  @RequirePermissions('live-classes:read')
  @ApiOperation({ summary: 'List Live Classes with filters (Scoped by Role)' })
  async findAll(@Req() req: any, @Query() query: QueryLiveClassDto) {
    const data = await this.liveClassService.findAll(
      req.tenant.id,
      req.user,
      query,
    );
    return {
      success: true,
      data,
      message: 'Live classes retrieved successfully.',
    };
  }

  // ==========================================
  // GET LIVE CLASS DETAILS
  // ==========================================
  @Get(':id')
  @RequirePermissions('live-classes:read')
  @ApiOperation({ summary: 'Get details of specific Live Class' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async findOne(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.findOne(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live class details retrieved successfully.',
    };
  }

  // ==========================================
  // GET ASSOCIATED RECORDING
  // ==========================================
  @Get(':id/recording')
  @RequirePermissions('live-classes:read')
  @ApiOperation({ summary: 'Get associated recorded class for this Live Class if available' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async getAssociatedRecording(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.getAssociatedRecording(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: data ? 'Associated recording retrieved.' : 'No active recording found for this live class.',
    };
  }

  // ==========================================
  // UPDATE LIVE CLASS
  // ==========================================
  @Patch(':id')
  @RequirePermissions('live-classes:update')
  @ApiOperation({ summary: 'Update scheduled Live Class details' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async update(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateLiveClassDto,
  ) {
    const data = await this.liveClassService.update(
      req.tenant.id,
      req.user,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Live class updated successfully.',
    };
  }

  // ==========================================
  // LIFECYCLE: START CLASS
  // ==========================================
  @Patch(':id/start')
  @RequirePermissions('live-classes:manage')
  @ApiOperation({ summary: 'Start scheduled Live Class (Transition to LIVE)' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async start(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.startClass(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live class is now LIVE.',
    };
  }

  // ==========================================
  // LIFECYCLE: COMPLETE CLASS
  // ==========================================
  @Patch(':id/complete')
  @RequirePermissions('live-classes:manage')
  @ApiOperation({ summary: 'Complete Live Class session' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async complete(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.completeClass(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live class session marked as completed.',
    };
  }

  // ==========================================
  // LIFECYCLE: CANCEL CLASS
  // ==========================================
  @Patch(':id/cancel')
  @RequirePermissions('live-classes:manage')
  @ApiOperation({ summary: 'Cancel scheduled Live Class' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async cancel(
    @Req() req: any,
    @Param('id') id: string,
    @Body('reason') reason?: string,
  ) {
    const data = await this.liveClassService.cancelClass(
      req.tenant.id,
      req.user,
      id,
      reason,
    );
    return {
      success: true,
      data,
      message: 'Live class has been cancelled.',
    };
  }

  // ==========================================
  // DELETE (SOFT DELETE) LIVE CLASS
  // ==========================================
  @Delete(':id')
  @RequirePermissions('live-classes:delete')
  @ApiOperation({ summary: 'Soft-delete Live Class record' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async remove(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.remove(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live class deleted successfully.',
    };
  }

  // ==========================================
  // CLASSROOM: GET HOST ACCESS
  // ==========================================
  @Post(':id/host')
  @RequirePermissions('live-classes:manage')
  @ApiOperation({ summary: 'Obtain host/instructor classroom access session' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async host(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.getHostAccess(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Host classroom access granted.',
    };
  }

  // ==========================================
  // ATTENDANCE & CLASSROOM: JOIN CLASS
  // ==========================================
  @Post(':id/join')
  @RequirePermissions('live-classes:read')
  @ApiOperation({ summary: 'Record participant attendance join timestamp' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async join(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.recordJoin(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Attendance join recorded.',
    };
  }

  // ==========================================
  // ATTENDANCE: LEAVE CLASS
  // ==========================================
  @Post(':id/leave')
  @RequirePermissions('live-classes:read')
  @ApiOperation({ summary: 'Record participant attendance exit timestamp' })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async leave(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.recordLeave(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Attendance exit recorded.',
    };
  }

  // ==========================================
  // ATTENDANCE: GET REPORT
  // ==========================================
  @Get(':id/attendance')
  @RequirePermissions('live-classes:read')
  @ApiOperation({
    summary: 'Get Live Class attendee list and duration breakdown',
  })
  @ApiParam({ name: 'id', description: 'Live Class UUID' })
  async getAttendance(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveClassService.getAttendanceReport(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live class attendance report retrieved.',
    };
  }
}
