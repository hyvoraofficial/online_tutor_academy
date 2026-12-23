import { Controller, Get, Post, Patch, Delete, Param, Query, Body, Req, UseGuards, ParseUUIDPipe, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { CommunicationService } from './communication.service';
import { CommunicationHubService } from './communication-hub.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Communication & Announcements Hub')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('communication')
export class CommunicationController {
  constructor(
    private readonly service: CommunicationService,
    private readonly hub: CommunicationHubService,
  ) {}

  // --- Legacy Conversations (preserved for backward compatibility) ---

  @Get('conversations')
  @RequirePermissions('communication:read')
  async list(@Req() req: any) {
    return this.service.listConversations(req.tenant.id, req.user.id, req.user.role);
  }

  @Post('conversations')
  @RequirePermissions('communication:create')
  async create(@Req() req: any, @Body() dto: any) {
    return this.service.createConversation(req.tenant.id, dto, req.user.id);
  }

  @Get('conversations/:id/messages')
  @RequirePermissions('communication:read')
  async messages(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getMessages(req.tenant.id, id, req.user.id, req.user.role);
  }

  @Post('conversations/:id/messages')
  @RequirePermissions('communication:create')
  async send(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { body: string }) {
    return this.service.sendMessage(req.tenant.id, id, dto.body, req.user.id, req.user.role);
  }

  @Get('logs')
  @RequirePermissions('settings:read')
  async logs(@Req() req: any) {
    return this.service.listLogs(req.tenant.id);
  }

  @Post('send')
  @RequirePermissions('notifications:manage')
  async sendOutbound(@Req() req: any, @Body() dto: any) {
    return this.service.queueOutboundNotification(req.tenant.id, dto);
  }

  // --- Internal Mailbox Hub (Inbox / Sent / Drafts / Archive / Trash) ---

  @Get('directory')
  @RequirePermissions('communication:read')
  @ApiOperation({ summary: 'Authorized messaging recipient directory' })
  async directory(@Req() req: any) {
    return this.hub.getAllowedRecipients(req.tenant.id, req.user.id, req.user.role);
  }

  @Get('mailbox')
  @RequirePermissions('communication:read')
  async mailbox(@Req() req: any, @Query('folder') folder = 'inbox') {
    return this.hub.listFolder(req.tenant.id, req.user.id, folder);
  }

  @Post('mailbox')
  @RequirePermissions('communication:create')
  async compose(@Req() req: any, @Body() dto: any) {
    return this.hub.composeOrSendMessage(req.tenant.id, req.user.id, req.user.role, dto);
  }

  @Patch('mailbox/:id/read')
  @RequirePermissions('communication:read')
  async markRead(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.hub.markRead(req.tenant.id, id, req.user.id);
  }

  @Patch('mailbox/:id/folder')
  @RequirePermissions('communication:read')
  async moveFolder(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: { folder: 'inbox' | 'archive' | 'trash' }) {
    return this.hub.moveFolder(req.tenant.id, id, req.user.id, dto.folder);
  }

  @Delete('mailbox/:id')
  @RequirePermissions('communication:read')
  async deleteForMe(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.hub.deleteForMe(req.tenant.id, id, req.user.id);
  }

  // --- Announcements ---

  @Get('announcements/me')
  async myAnnouncements(@Req() req: any) {
    return this.hub.listMyAnnouncements(req.tenant.id, req.user.id);
  }

  @Post('announcements/:id/acknowledge')
  async acknowledge(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.hub.acknowledgeAnnouncement(req.tenant.id, id, req.user.id);
  }

  @Get('announcements/managed')
  @ApiOperation({ summary: 'Admin & Tutor: view managed/published announcements and read analytics' })
  async managedAnnouncements(@Req() req: any) {
    if (req.user.role !== 'ACADEMY_ADMIN' && req.user.role !== 'TEACHER') {
      throw new ForbiddenException('Only administrators and tutors can manage announcements.');
    }
    return this.hub.listManagedAnnouncements(req.tenant.id, req.user.id, req.user.role);
  }

  @Get('announcements')
  @RequirePermissions('notifications:manage')
  async listAnnouncements(@Req() req: any) {
    return this.hub.listAnnouncementsAdmin(req.tenant.id);
  }

  @Post('announcements')
  @ApiOperation({ summary: 'Admin (all audiences) & Tutor (students/courses only) publish announcement' })
  async createAnnouncement(@Req() req: any, @Body() dto: any) {
    if (req.user.role !== 'ACADEMY_ADMIN' && req.user.role !== 'TEACHER') {
      throw new ForbiddenException('Only administrators and tutors can publish announcements.');
    }
    if (req.user.role === 'TEACHER') {
      const target = String(dto?.audienceType || 'ALL_STUDENTS').toUpperCase();
      if (!['ALL_STUDENTS', 'COURSE', 'SELECTED'].includes(target)) {
        throw new ForbiddenException('Tutors may only send announcements to students or their courses.');
      }
    }
    return this.hub.createAndMaybePublishAnnouncement(req.tenant.id, dto, req.user.id);
  }

  @Post('announcements/:id/publish')
  @RequirePermissions('notifications:manage')
  async publishAnnouncement(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.hub.publishAnnouncement(req.tenant.id, id, req.user.id);
  }
}
