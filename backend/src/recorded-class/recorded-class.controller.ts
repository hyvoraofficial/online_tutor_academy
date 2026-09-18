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
  ApiBearerAuth,
} from '@nestjs/swagger';
import { RecordedClassService } from './recorded-class.service';
import { CreateRecordedClassDto } from './dto/create-recorded-class.dto';
import { UpdateRecordedClassDto } from './dto/update-recorded-class.dto';
import { QueryRecordedClassDto } from './dto/query-recorded-class.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Recorded Classes')
@ApiBearerAuth()
@ApiHeader({
  name: 'X-Academy-Subdomain',
  description: 'Academy subdomain tenant descriptor (e.g. demo)',
  required: true,
})
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('recorded-classes')
export class RecordedClassController {
  constructor(private readonly recordedClassService: RecordedClassService) {}

  // ==========================================
  // DIRECT UPLOAD URL GENERATION
  // ==========================================
  @Post('upload-url')
  @RequirePermissions('recorded-classes:create')
  @ApiOperation({ summary: 'Generate pre-signed direct upload URL for video or resources' })
  async getUploadUrl(@Req() req: any, @Body() dto: CreateUploadUrlDto) {
    const data = await this.recordedClassService.getUploadUrl(
      req.tenant.id,
      req.user,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Signed upload URL generated.',
    };
  }

  // ==========================================
  // CREATE RECORDED CLASS
  // ==========================================
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('recorded-classes:create')
  @ApiOperation({ summary: 'Create a new recorded lecture' })
  async create(@Req() req: any, @Body() dto: CreateRecordedClassDto) {
    const data = await this.recordedClassService.create(
      req.tenant.id,
      req.user,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Recorded class created successfully.',
    };
  }

  // ==========================================
  // LIST RECORDED CLASSES
  // ==========================================
  @Get()
  @RequirePermissions('recorded-classes:read')
  @ApiOperation({ summary: 'List recorded classes with filters and pagination' })
  async findAll(@Req() req: any, @Query() query: QueryRecordedClassDto) {
    const data = await this.recordedClassService.findAll(
      req.tenant.id,
      req.user,
      query,
    );
    return {
      success: true,
      data,
      message: 'Recorded classes retrieved successfully.',
    };
  }

  // ==========================================
  // GET RECORDED CLASS DETAILS
  // ==========================================
  @Get(':id')
  @RequirePermissions('recorded-classes:read')
  @ApiOperation({ summary: 'Get details and playback URL for recorded class' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async findOne(@Req() req: any, @Param('id') id: string) {
    const data = await this.recordedClassService.findOne(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Recorded class details retrieved successfully.',
    };
  }

  // ==========================================
  // UPDATE RECORDED CLASS
  // ==========================================
  @Patch(':id')
  @RequirePermissions('recorded-classes:update')
  @ApiOperation({ summary: 'Update recorded class metadata' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async update(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateRecordedClassDto,
  ) {
    const data = await this.recordedClassService.update(
      req.tenant.id,
      req.user,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Recorded class updated successfully.',
    };
  }

  // ==========================================
  // PUBLISH RECORDED CLASS
  // ==========================================
  @Patch(':id/publish')
  @RequirePermissions('recorded-classes:update')
  @ApiOperation({ summary: 'Publish recorded class to enrolled students' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async publish(@Req() req: any, @Param('id') id: string) {
    const data = await this.recordedClassService.publish(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Recorded class published successfully.',
    };
  }

  // ==========================================
  // UNPUBLISH RECORDED CLASS
  // ==========================================
  @Patch(':id/unpublish')
  @RequirePermissions('recorded-classes:update')
  @ApiOperation({ summary: 'Unpublish recorded class' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async unpublish(@Req() req: any, @Param('id') id: string) {
    const data = await this.recordedClassService.unpublish(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Recorded class unpublished.',
    };
  }

  // ==========================================
  // ARCHIVE RECORDED CLASS
  // ==========================================
  @Patch(':id/archive')
  @RequirePermissions('recorded-classes:manage')
  @ApiOperation({ summary: 'Archive recorded class' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async archive(@Req() req: any, @Param('id') id: string) {
    const data = await this.recordedClassService.archive(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Recorded class archived.',
    };
  }

  // ==========================================
  // DELETE RECORDED CLASS
  // ==========================================
  @Delete(':id')
  @RequirePermissions('recorded-classes:delete')
  @ApiOperation({ summary: 'Soft-delete recorded class' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async remove(@Req() req: any, @Param('id') id: string) {
    const data = await this.recordedClassService.remove(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Recorded class deleted successfully.',
    };
  }

  // ==========================================
  // STUDENT: UPDATE WATCH PROGRESS
  // ==========================================
  @Post(':id/progress')
  @RequirePermissions('recorded-classes:read')
  @ApiOperation({ summary: 'Sync student watch progress and completion status' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async updateProgress(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateProgressDto,
  ) {
    const data = await this.recordedClassService.updateProgress(
      req.tenant.id,
      req.user,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Watch progress updated.',
    };
  }

  // ==========================================
  // STUDENT: GET WATCH PROGRESS
  // ==========================================
  @Get(':id/progress')
  @RequirePermissions('recorded-classes:read')
  @ApiOperation({ summary: 'Get current student watch progress for lecture' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async getProgress(@Req() req: any, @Param('id') id: string) {
    const data = await this.recordedClassService.getProgress(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Watch progress retrieved.',
    };
  }

  // ==========================================
  // ANALYTICS
  // ==========================================
  @Get(':id/analytics')
  @RequirePermissions('recorded-classes:manage')
  @ApiOperation({ summary: 'Get watch analytics for a recorded lecture' })
  @ApiParam({ name: 'id', description: 'Recorded Class UUID' })
  async getAnalytics(@Req() req: any, @Param('id') id: string) {
    const data = await this.recordedClassService.getAnalytics(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Lecture analytics retrieved.',
    };
  }
}
