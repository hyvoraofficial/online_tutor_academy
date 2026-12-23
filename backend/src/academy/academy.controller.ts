import {
  Controller,
  Get,
  Patch,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AcademyService } from './academy.service';
import { UpdateAcademySettingsDto } from './dto/update-academy-settings.dto';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Institution Settings')
@Controller('academy')
export class AcademyController {
  constructor(private readonly academyService: AcademyService) {}

  // Public non-sensitive branding config for login/landing/TenantProvider
  @Get('public-config')
  @ApiHeader({ name: 'X-Academy-Subdomain', required: false })
  @UseGuards(TenantGuard)
  @ApiOperation({
    summary: 'Retrieve public branding metadata for ScholarB Academy',
  })
  async getPublicConfig(@Req() req: any) {
    const data = await this.academyService.findOne(req.tenant.id);
    const s = data.settings;
    return {
      success: true,
      data: {
        academy: {
          id: data.id,
          name: data.name,
          subdomain: data.subdomain,
          domain: data.domain,
          status: data.status,
        },
        settings: s
          ? {
              name: data.name,
              logoId: s.logoId,
              faviconId: s.faviconId,
              primaryColor: s.primaryColor,
              secondaryColor: s.secondaryColor,
              email: s.email,
              phone: s.phone,
              address: s.address,
              socialLinks: s.socialLinks,
              seoSettings: s.seoSettings,
            }
          : null,
        appMode: process.env.APP_MODE === 'production' ? 'production' : 'demo',
      },
      message: 'Public institution configuration fetched successfully.',
    };
  }

  // 1. Get settings for active institution (authenticated)
  @Get('settings')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('settings:read')
  @ApiOperation({
    summary: 'Retrieve settings and branding variables for ScholarB Academy',
  })
  async getSettings(@Req() req: any) {
    const data = await this.academyService.findOne(req.tenant.id);
    return {
      success: true,
      data: data.settings,
      message: 'Active settings fetched successfully.',
    };
  }

  // 2. Update settings for active institution (Admin only)
  @Patch('settings')
  @ApiBearerAuth()
  @ApiHeader({ name: 'X-Academy-Subdomain', required: true })
  @UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
  @RequirePermissions('settings:update')
  @ApiOperation({
    summary: 'Update settings and branding variables for ScholarB Academy',
  })
  async updateSettings(@Req() req: any, @Body() dto: UpdateAcademySettingsDto) {
    const data = await this.academyService.updateSettings(req.tenant.id, dto);
    return {
      success: true,
      data,
      message: 'Active settings updated successfully.',
    };
  }
}
