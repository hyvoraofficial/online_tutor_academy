import {
  CanActivate,
  ExecutionContext,
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Extract subdomain from header, query parameter, or host header
    let subdomain =
      (request.headers['x-academy-subdomain'] as string) ||
      (request.query?.subdomain as string) ||
      (request.query?.tenant as string) ||
      (request.query?.x_subdomain as string);

    // Fallback resolution from Host header (e.g., demo.hyvora.com)
    if (!subdomain && request.headers.host) {
      const host = request.headers.host.split(':')[0];
      const parts = host.split('.');
      if (parts.length > 2 && parts[0] !== 'www' && parts[0] !== 'app') {
        subdomain = parts[0];
      }
    }

    if (typeof subdomain === 'string') {
      subdomain = subdomain.trim().toLowerCase();
    }

    if (!subdomain) {
      throw new BadRequestException(
        'Tenant subdomain header (X-Academy-Subdomain) is required.',
      );
    }

    // Platform context is strictly enforced to SUPER_ADMIN in AuthService and RbacGuard
    if (subdomain === 'platform' || subdomain === 'platform-global') {
      request.tenant = { id: 'platform', name: 'HYVORA Platform' };
      return true;
    }

    // Fetch matching active, non-deleted Academy (never fall back to another tenant)
    const academy = await this.prisma.academy.findFirst({
      where: { subdomain, deletedAt: null },
    });

    if (!academy) {
      throw new NotFoundException(
        `Academy tenant with subdomain "${subdomain}" not found.`,
      );
    }

    if (academy.status !== 'active') {
      throw new BadRequestException(
        `Academy "${academy.name}" status is suspended or inactive.`,
      );
    }

    // Attach active tenant info to request object
    request.tenant = academy;

    return true;
  }
}
