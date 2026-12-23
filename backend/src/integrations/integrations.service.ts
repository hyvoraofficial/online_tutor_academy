import { Injectable, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { encryptSecretJson } from '../common/utils/money.util';

export type ProviderType =
  | 'payment'
  | 'email'
  | 'otp'
  | 'sms'
  | 'whatsapp'
  | 'video'
  | 'calendar'
  | 'ai'
  | 'website';

export interface ProviderStatus {
  providerType: ProviderType;
  providerName: string;
  mode: 'demo' | 'production';
  status: 'connected' | 'simulated_demo' | 'provider_config_required';
  note: string;
}

@Injectable()
export class IntegrationsService {
  constructor(private readonly prisma: PrismaService) {}

  getAppMode(): 'demo' | 'production' {
    return process.env.APP_MODE === 'production' ? 'production' : 'demo';
  }

  assertDemoSimulationAllowed(feature: string): void {
    if (this.getAppMode() === 'production') {
      throw new ForbiddenException(
        `Simulated ${feature} is disabled in production mode. Configure a live provider first.`,
      );
    }
  }

  async listProviders(academyId: string): Promise<{
    appMode: 'demo' | 'production';
    providers: ProviderStatus[];
    configs: any[];
  }> {
    const mode = this.getAppMode();
    const configs = await this.prisma.integrationConfig.findMany({
      where: { academyId },
      select: {
        id: true,
        providerType: true,
        providerName: true,
        mode: true,
        isEnabled: true,
        publicConfig: true,
        status: true,
        lastVerifiedAt: true,
        updatedAt: true,
      },
      orderBy: { providerType: 'asc' },
    });

    const jitsiReady = Boolean(
      process.env.JITSI_APP_ID && process.env.JITSI_APP_SECRET,
    );
    const paymentReady = Boolean(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_WEBHOOK_SECRET,
    );
    const emailReady = Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);

    const providers: ProviderStatus[] = [
      {
        providerType: 'video',
        providerName: 'jitsi',
        mode,
        status: jitsiReady
          ? 'connected'
          : mode === 'demo'
            ? 'simulated_demo'
            : 'provider_config_required',
        note: jitsiReady
          ? 'JaaS/JWT signed Jitsi configured.'
          : 'Open Jitsi room mode active; configure JITSI_APP_ID/SECRET for signed rooms.',
      },
      {
        providerType: 'payment',
        providerName: 'razorpay',
        mode,
        status: paymentReady
          ? 'connected'
          : mode === 'demo'
            ? 'simulated_demo'
            : 'provider_config_required',
        note: paymentReady
          ? 'Webhook secret configured (HMAC fail-closed verified).'
          : mode === 'demo'
            ? 'Demo simulation available (labeled isSimulated=true; separate from real transactions).'
            : 'Configure RAZORPAY_KEY_ID and RAZORPAY_WEBHOOK_SECRET.',
      },
      {
        providerType: 'email',
        providerName: process.env.EMAIL_PROVIDER || 'smtp',
        mode,
        status: emailReady
          ? 'connected'
          : mode === 'demo'
            ? 'simulated_demo'
            : 'provider_config_required',
        note: emailReady
          ? 'Email transport configured.'
          : 'Emails are logged as simulated in communication_logs (never marked delivered).',
      },
      {
        providerType: 'sms',
        providerName: 'sms_gateway',
        mode,
        status: mode === 'demo' ? 'simulated_demo' : 'provider_config_required',
        note: 'Interface ready for Twilio / MSG91 configuration.',
      },
      {
        providerType: 'whatsapp',
        providerName: 'whatsapp_business',
        mode,
        status: mode === 'demo' ? 'simulated_demo' : 'provider_config_required',
        note: 'Interface ready for Meta WhatsApp Business API.',
      },
      {
        providerType: 'otp',
        providerName: 'otp_service',
        mode,
        status: mode === 'demo' ? 'simulated_demo' : 'provider_config_required',
        note: 'Interface ready; simulated OTP blocked in production.',
      },
      {
        providerType: 'calendar',
        providerName: 'google_outlook_ics',
        mode,
        status: 'simulated_demo',
        note: 'In-app IANA timezone calendar & ICS export active; OAuth sync configurable later.',
      },
      {
        providerType: 'ai',
        providerName: 'ai_assistant',
        mode,
        status: 'provider_config_required',
        note: 'Optional layer only. Core tutor matching, automation & analytics run deterministically without AI.',
      },
      {
        providerType: 'website',
        providerName: 'scholarb_wordpress_webhook',
        mode,
        status: process.env.PUBLIC_WEBHOOK_API_KEY
          ? 'connected'
          : 'provider_config_required',
        note: 'Secure POST /api/v1/crm/public/enquiry & /api/v1/demos/public/request ready for scholarb.com.',
      },
    ];

    return { appMode: mode, providers, configs };
  }

  async upsertConfig(
    academyId: string,
    dto: {
      providerType: ProviderType;
      providerName: string;
      isEnabled?: boolean;
      publicConfig?: Record<string, any>;
      secrets?: Record<string, any>;
    },
  ) {
    if (!dto.providerType || !dto.providerName) {
      throw new BadRequestException('providerType and providerName are required.');
    }

    const encryptedSecrets =
      dto.secrets && Object.keys(dto.secrets).length > 0
        ? encryptSecretJson(dto.secrets)
        : undefined;

    return this.prisma.integrationConfig.upsert({
      where: {
        uq_integration_provider: {
          academyId,
          providerType: dto.providerType,
          providerName: dto.providerName,
        },
      },
      update: {
        isEnabled: dto.isEnabled ?? false,
        publicConfig: dto.publicConfig ?? {},
        ...(encryptedSecrets ? { encryptedSecrets } : {}),
        status: encryptedSecrets ? 'configured' : 'not_configured',
        mode: this.getAppMode(),
      },
      create: {
        academyId,
        providerType: dto.providerType,
        providerName: dto.providerName,
        mode: this.getAppMode(),
        isEnabled: dto.isEnabled ?? false,
        publicConfig: dto.publicConfig ?? {},
        encryptedSecrets: encryptedSecrets ?? null,
        status: encryptedSecrets ? 'configured' : 'not_configured',
      },
      select: {
        id: true,
        providerType: true,
        providerName: true,
        mode: true,
        isEnabled: true,
        publicConfig: true,
        status: true,
        updatedAt: true,
      },
    });
  }
}
