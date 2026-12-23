import { Controller, Get, Put, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { IntegrationsService, ProviderType } from './integrations.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Integrations')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get('status')
  @RequirePermissions('settings:read')
  @ApiOperation({ summary: 'Honest non-secret runtime availability matrix for all external services' })
  async status() {
    const appMode = process.env.APP_MODE === 'production' ? 'production' : 'demo';
    const has = (k: string) => Boolean(process.env[k] && process.env[k]!.trim().length > 0);
    const items = [
      { key: 'payments_razorpay', category: 'Payments', provider: 'Razorpay', required: false, features: 'Online fee/course/sponsor payments (internal wallet works without this)', envVars: ['RAZORPAY_KEY_ID', 'RAZORPAY_WEBHOOK_SECRET'], status: has('RAZORPAY_KEY_ID') && has('RAZORPAY_WEBHOOK_SECRET') ? (appMode === 'production' ? 'CONFIGURED_NOT_VERIFIED' : 'TEST_MODE') : 'NOT_CONFIGURED' },
      { key: 'payouts_bank', category: 'Banking & Payouts', provider: 'RazorpayX / Bank API', required: false, features: 'Automated tutor bank payouts (internal payroll calculation works without this)', envVars: [], status: 'EXTERNAL_APPROVAL_REQUIRED' },
      { key: 'video_jitsi', category: 'Video Classes', provider: 'Jitsi / JaaS', required: false, features: 'Live virtual classroom links (internal scheduling & attendance work without this)', envVars: ['JITSI_DOMAIN', 'JITSI_APP_ID', 'JITSI_APP_SECRET'], status: has('JITSI_APP_ID') && has('JITSI_APP_SECRET') ? 'CONFIGURED_NOT_VERIFIED' : has('JITSI_DOMAIN') ? 'TEST_MODE' : 'NOT_CONFIGURED' },
      { key: 'email_transactional', category: 'Email', provider: 'Resend / SMTP', required: false, features: 'External activation, reset & guardian emails (internal mailbox works without this)', envVars: ['EMAIL_PROVIDER', 'RESEND_API_KEY', 'SMTP_HOST'], status: has('RESEND_API_KEY') || has('SMTP_HOST') ? 'CONFIGURED_NOT_VERIFIED' : 'NOT_CONFIGURED' },
      { key: 'sms_otp', category: 'SMS & OTP', provider: 'MSG91 / Twilio', required: false, features: 'External SMS alerts & OTP (internal notifications work without this)', envVars: [], status: 'NOT_CONFIGURED' },
      { key: 'whatsapp', category: 'WhatsApp', provider: 'Meta WhatsApp Business API', required: false, features: 'External guardian/student WhatsApp messages', envVars: [], status: 'NOT_CONFIGURED' },
      { key: 'storage_supabase', category: 'File Storage', provider: 'Supabase Storage / S3', required: true, features: 'Durable private buckets for materials, submissions, receipts & attachments', envVars: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'STORAGE_BUCKET_NAME'], status: has('SUPABASE_URL') && has('SUPABASE_SERVICE_ROLE_KEY') ? 'CONFIGURED_NOT_VERIFIED' : 'NOT_CONFIGURED' },
      { key: 'calendar_sync', category: 'Calendar', provider: 'Google Calendar / Microsoft Graph', required: false, features: 'Two-way external calendar sync (internal TZ-aware calendar works independently)', envVars: [], status: 'NOT_CONFIGURED' },
      { key: 'shipping', category: 'Shipping', provider: 'Shiprocket / Courier API', required: false, features: 'Physical kit courier tracking (manual fulfillment works independently)', envVars: [], status: 'NOT_CONFIGURED' },
      { key: 'accounting', category: 'Accounting & Tax', provider: 'Zoho Books / GST e-Invoicing', required: false, features: 'Statutory accounting sync (double-entry operational ledger works independently)', envVars: [], status: 'EXTERNAL_APPROVAL_REQUIRED' },
      { key: 'ai_assistant', category: 'AI', provider: 'Gemini / OpenAI', required: false, features: 'Optional AI drafting & analytics (zero core dependencies)', envVars: [], status: 'DISABLED' },
      { key: 'zoho_migration', category: 'Zoho Migration', provider: 'CSV Dry-Run Import', required: false, features: 'Offline validated CSV migration pipeline', envVars: [], status: 'CONFIGURED' },
      { key: 'monitoring', category: 'Monitoring', provider: 'Sentry / Better Stack', required: false, features: 'External error tracking & uptime (structured logs & /health active internally)', envVars: [], status: 'NOT_CONFIGURED' },
      { key: 'captcha', category: 'Security', provider: 'Cloudflare Turnstile', required: false, features: 'Public enquiry CAPTCHA (rate limiting active independently)', envVars: [], status: 'NOT_CONFIGURED' },
    ];
    return { appMode, checkedAt: new Date().toISOString(), integrations: items };
  }

  @Get()
  @RequirePermissions('settings:read')
  @ApiOperation({ summary: 'List integration provider statuses and APP_MODE' })
  async list(@Req() req: any) {
    return this.integrationsService.listProviders(req.tenant.id);
  }

  @Put()
  @RequirePermissions('settings:update')
  @ApiOperation({ summary: 'Configure an external provider (secrets encrypted at rest)' })
  async upsert(
    @Req() req: any,
    @Body()
    dto: {
      providerType: ProviderType;
      providerName: string;
      isEnabled?: boolean;
      publicConfig?: Record<string, any>;
      secrets?: Record<string, any>;
    },
  ) {
    return this.integrationsService.upsertConfig(req.tenant.id, dto);
  }
}
