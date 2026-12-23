import {
  CanActivate,
  ExecutionContext,
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const DEFAULT_TENANT_DOMAIN_MAP: Record<string, string> = {
  'scholarb.com': 'scholarb',
  'www.scholarb.com': 'scholarb',
  'app.scholarb.com': 'scholarb',
  'demo.scholarb.com': 'scholarb',
};

export function parseTenantDomainMap(raw?: string): Record<string, string> {
  const merged: Record<string, string> = { ...DEFAULT_TENANT_DOMAIN_MAP };
  if (!raw || !raw.trim()) return merged;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        for (const [host, sub] of Object.entries(parsed)) {
          if (
            typeof host === 'string' &&
            typeof sub === 'string' &&
            host.trim() &&
            sub.trim()
          ) {
            merged[host.trim().toLowerCase()] = sub.trim().toLowerCase();
          }
        }
      }
      return merged;
    } catch {
      return merged;
    }
  }
  for (const pair of trimmed.split(',')) {
    const [host, sub] = pair.split('=').map((s) => s?.trim().toLowerCase());
    if (host && sub) {
      merged[host] = sub;
    }
  }
  return merged;
}

function extractHostname(urlOrHost?: string): string | null {
  if (!urlOrHost || typeof urlOrHost !== 'string') return null;
  try {
    if (urlOrHost.includes('://')) {
      return new URL(urlOrHost).hostname.toLowerCase();
    }
    return urlOrHost.split(':')[0].trim().toLowerCase() || null;
  } catch {
    return null;
  }
}

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const domainMap = parseTenantDomainMap(process.env.TENANT_DOMAIN_MAP);

    // Extract explicit tenant identifier from header or query parameter
    const rawHeaderOrQuery =
      (request.headers['x-academy-subdomain'] as string) ||
      (request.query?.subdomain as string) ||
      (request.query?.tenant as string) ||
      (request.query?.x_subdomain as string);

    const requestOriginHost =
      extractHostname(request.headers?.origin) ||
      extractHostname(request.headers?.referer);
    const requestHost = extractHostname(request.headers?.host);

    let tenantIdentifier =
      typeof rawHeaderOrQuery === 'string'
        ? rawHeaderOrQuery.trim().toLowerCase()
        : '';

    let customDomainCandidate: string | null = null;

    // 1. Resolve explicit header/query through configurable domain-to-tenant map
    if (tenantIdentifier) {
      if (domainMap[tenantIdentifier]) {
        // Direct mapped domain passed in header (e.g. X-Academy-Subdomain: eduerp.hyvorademo.in)
        customDomainCandidate = tenantIdentifier;
        tenantIdentifier = domainMap[tenantIdentifier];
      } else if (
        requestOriginHost &&
        domainMap[requestOriginHost] &&
        requestOriginHost.startsWith(`${tenantIdentifier}.`)
      ) {
        // Mapped frontend host (e.g. Origin: https://eduerp.hyvorademo.in sending X-Academy-Subdomain: eduerp)
        customDomainCandidate = requestOriginHost;
        tenantIdentifier = domainMap[requestOriginHost];
      } else if (tenantIdentifier.includes('.')) {
        customDomainCandidate = tenantIdentifier;
      }
    } else if (requestHost) {
      // 2. Fallback resolution from Host header (mapped domain, custom domain, or subdomain)
      if (domainMap[requestHost]) {
        customDomainCandidate = requestHost;
        tenantIdentifier = domainMap[requestHost];
      } else {
        const parts = requestHost.split('.');
        if (parts.length > 2 && parts[0] !== 'www' && parts[0] !== 'app') {
          tenantIdentifier = parts[0];
          customDomainCandidate = requestHost;
        } else if (parts.length >= 2) {
          customDomainCandidate = requestHost;
        }
      }
    }

    if (!tenantIdentifier && !customDomainCandidate) {
      throw new BadRequestException(
        'Tenant subdomain header (X-Academy-Subdomain) is required.',
      );
    }

    // Platform / Super Admin context is disabled in ScholarB Academy single-institution deployment
    if (
      tenantIdentifier === 'platform' ||
      tenantIdentifier === 'platform-global'
    ) {
      throw new NotFoundException(
        'Platform administration context is not enabled for this deployment.',
      );
    }

    // Fetch exact matching non-deleted Academy by registered subdomain or custom domain
    // (Never falls back to first active academy!)
    const matchClauses: Array<{ subdomain?: string; domain?: string }> = [];
    if (tenantIdentifier) {
      matchClauses.push({ subdomain: tenantIdentifier });
    }
    if (customDomainCandidate) {
      matchClauses.push({ domain: customDomainCandidate });
    }

    const academy = await this.prisma.academy.findFirst({
      where: {
        OR: matchClauses,
        deletedAt: null,
      },
    });

    if (!academy) {
      throw new NotFoundException(
        `Academy tenant with subdomain "${tenantIdentifier || customDomainCandidate}" not found.`,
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
