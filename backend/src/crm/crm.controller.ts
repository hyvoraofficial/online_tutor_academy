import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Headers,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { CrmService } from './crm.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('CRM & Enquiries')
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@Controller('crm')
export class CrmController {
  constructor(private readonly crmService: CrmService) {}

  // Public enquiry submission (from ScholarB landing / scholarb.com integration)
  @Post('public/enquiry')
  @UseGuards(TenantGuard)
  @ApiOperation({ summary: 'Submit a public parent or customer enquiry into CRM' })
  async publicEnquiry(
    @Req() req: any,
    @Headers('x-webhook-key') webhookKey: string | undefined,
    @Body() dto: any,
  ) {
    // If PUBLIC_WEBHOOK_API_KEY is configured and caller is server-to-server, allow validated key
    if (process.env.PUBLIC_WEBHOOK_API_KEY && webhookKey && webhookKey !== process.env.PUBLIC_WEBHOOK_API_KEY) {
      throw new ForbiddenException('Invalid webhook API key.');
    }
    return this.crmService.createLead(req.tenant.id, { ...dto, sourceCode: dto.sourceCode || 'website' });
  }

  @Get('pipeline')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:read')
  async pipeline(@Req() req: any) {
    return this.crmService.getPipelineSummary(req.tenant.id);
  }

  @Get('leads')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:read')
  async listLeads(@Req() req: any, @Query() query: any) {
    return this.crmService.listLeads(req.tenant.id, query);
  }

  @Post('leads')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:manage')
  async createLead(@Req() req: any, @Body() dto: any) {
    return this.crmService.createLead(req.tenant.id, dto, req.user.id);
  }

  @Get('leads/:id')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:read')
  async getLead(@Req() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.crmService.getLead(req.tenant.id, id);
  }

  @Patch('leads/:id')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:manage')
  async updateLead(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.crmService.updateLead(req.tenant.id, id, dto, req.user.id);
  }

  @Get('follow-ups')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:read')
  async listFollowUps(@Req() req: any, @Query('status') status?: string) {
    return this.crmService.listFollowUps(req.tenant.id, status);
  }

  @Post('leads/:id/follow-ups')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:manage')
  async addFollowUp(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.crmService.addFollowUp(req.tenant.id, id, dto, req.user.id);
  }

  @Patch('follow-ups/:id/complete')
  @ApiBearerAuth()
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('crm:manage')
  async completeFollowUp(@Req() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.crmService.completeFollowUp(req.tenant.id, id, dto, req.user.id);
  }
}
