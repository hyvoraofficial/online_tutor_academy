import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

function extractCookieToken(req: any, name: string): string | null {
  const header = req?.headers?.cookie;
  if (!header || typeof header !== 'string') return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name && rest.length > 0) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req) => extractCookieToken(req, 'hyvora_access_token'),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('jwt.secret'),
    });
  }

  async validate(payload: {
    sub: string;
    email: string;
    academyId: string;
    role: string;
    type?: string;
  }) {
    if (!payload?.sub || !payload?.academyId) {
      throw new UnauthorizedException('Invalid authentication token payload.');
    }

    // Reject refresh tokens used as access tokens
    if (payload.type && payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type for authentication.');
    }

    const user = await this.prisma.user.findFirst({
      where: {
        id: payload.sub,
        academyId: payload.academyId,
        deletedAt: null,
        status: 'active',
      },
      include: {
        userRoles: {
          where: {
            deletedAt: null,
            role: { deletedAt: null },
          },
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException(
        'Account not found, inactive, or deleted.',
      );
    }

    const activeRoleCodes = user.userRoles
      .map((ur) => ur.role?.code?.toUpperCase())
      .filter(Boolean) as string[];

    if (activeRoleCodes.length === 0) {
      throw new UnauthorizedException('Account has no active assigned roles.');
    }

    // Verify requested role in token is still actively assigned to this user in DB
    const tokenRole = payload.role?.toUpperCase();
    const effectiveRole =
      tokenRole && activeRoleCodes.includes(tokenRole)
        ? tokenRole
        : activeRoleCodes[0];

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      academyId: user.academyId,
      role: effectiveRole,
      roles: activeRoleCodes,
    };
  }
}
