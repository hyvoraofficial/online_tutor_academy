import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+~|}{[\]:;?><,./-]).{8,}$/;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private safeCompareHex(a: string, b: string): boolean {
    if (!a || !b || a.length !== b.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
    } catch {
      return false;
    }
  }

  async authenticate(
    academyId: string,
    dto: LoginDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const isPlatformContext =
      academyId === 'platform' || academyId === 'platform-global';
    const searchIdentifier = dto.email.trim().toLowerCase();
    const isEmailInput = searchIdentifier.includes('@');

    const activeUserRolesInclude = {
      userRoles: {
        where: { deletedAt: null, role: { deletedAt: null } },
        include: { role: true },
      },
    };

    // 1. Strictly scoped lookup by exact email (or literal username in email column) within the requested academy
    //    (Platform context only permits SUPER_ADMIN users, verified below)
    let user = await this.prisma.user.findFirst({
      where: {
        email: { equals: searchIdentifier, mode: 'insensitive' },
        deletedAt: null,
        ...(!isPlatformContext ? { academyId } : {}),
      },
      include: activeUserRolesInclude,
    });

    // 2. Username login support (non-email identifiers strictly scoped to the requested academy)
    // 2.0 Explicit local-demo-only username aliases (NEVER active in APP_MODE=production).
    //     Maps simple presentation usernames to existing DB records; still executes full
    //     DB lookup, active-status check, bcrypt password verification, role check & JWT issuance.
    if (!user && !isEmailInput && !isPlatformContext && process.env.APP_MODE === 'demo' && process.env.NODE_ENV !== 'production') {
      const DEMO_USERNAME_ALIASES: Record<string, string> = {
        admin: 'director@scholarb.example',
        director: 'director@scholarb.example',
        finance: 'finance@scholarb.example',
        coordinator: 'coordinator@scholarb.example',
        tutor: 'suresh.cnc@scholarb.example',
        tutor1: 'suresh.cnc@scholarb.example',
        tutor2: 'nisha.music@scholarb.example',
        tutor3: 'dev.cad@scholarb.example',
        tutor4: 'anita.tech@scholarb.example',
        student: 'aarav@student.scholarb.example',
        student1: 'aarav@student.scholarb.example',
        student2: 'ananya@student.scholarb.example',
        student3: 'rohan@student.scholarb.example',
        student4: 'meera@student.scholarb.example',
        student5: 'vihaan@student.scholarb.example',
        student6: 'diya@student.scholarb.example',
        student7: 'arjun@student.scholarb.example',
        student8: 'kavya@student.scholarb.example',
      };
      const mappedEmail = DEMO_USERNAME_ALIASES[searchIdentifier];
      if (mappedEmail) {
        user = await this.prisma.user.findFirst({
          where: {
            academyId,
            email: { equals: mappedEmail, mode: 'insensitive' },
            deletedAt: null,
          },
          include: activeUserRolesInclude,
        });
      }
    }

    if (!user && !isEmailInput && !isPlatformContext) {
      // 2a. Match unique email local-part within this academy (e.g. "alex.tutor" -> "alex.tutor@scholarb.com")
      const localPartMatches = await this.prisma.user.findMany({
        where: {
          academyId,
          deletedAt: null,
          email: { startsWith: `${searchIdentifier}@`, mode: 'insensitive' },
        },
        include: activeUserRolesInclude,
        take: 2,
      });
      if (localPartMatches.length === 1) {
        user = localPartMatches[0];
      }
    }

    // 2b. "admin" username alias -> resolves strictly to the active ACADEMY_ADMIN within this academy
    //     (Still requires full status check, role check, and bcrypt password verification!)
    if (!user && !isEmailInput && !isPlatformContext && searchIdentifier === 'admin') {
      const requestedRoleUpper = dto.role ? dto.role.toUpperCase() : null;
      if (!requestedRoleUpper || requestedRoleUpper === 'ACADEMY_ADMIN') {
        const adminMatches = await this.prisma.user.findMany({
          where: {
            academyId,
            deletedAt: null,
            userRoles: {
              some: {
                deletedAt: null,
                role: { code: 'ACADEMY_ADMIN', deletedAt: null },
              },
            },
          },
          include: activeUserRolesInclude,
          take: 2,
        });
        if (adminMatches.length === 1) {
          user = adminMatches[0];
        }
      }
    }

    // 3. Fallback: Search by Teacher Employee Number within the same academy
    if (!user && !isPlatformContext) {
      const teacherRecord = await this.prisma.teacher.findFirst({
        where: {
          academyId,
          employeeNumber: { equals: searchIdentifier, mode: 'insensitive' },
          deletedAt: null,
          user: { deletedAt: null },
        },
        include: {
          user: {
            include: activeUserRolesInclude,
          },
        },
      });
      if (teacherRecord?.user) {
        user = teacherRecord.user;
      }
    }

    // 4. Fallback: Search by Student Admission Number within the same academy
    if (!user && !isPlatformContext) {
      const studentRecord = await this.prisma.student.findFirst({
        where: {
          academyId,
          admissionNumber: { equals: searchIdentifier, mode: 'insensitive' },
          deletedAt: null,
          user: { deletedAt: null },
        },
        include: {
          user: {
            include: activeUserRolesInclude,
          },
        },
      });
      if (studentRecord?.user) {
        user = studentRecord.user;
      }
    }

    if (!user) {
      await this.prisma.loginActivity.create({
        data: {
          attemptedEmail: dto.email,
          status: 'failed',
          ipAddress,
          userAgent,
        },
      });
      throw new UnauthorizedException(
        'Invalid login email address or password.',
      );
    }

    // Reject inactive, suspended, or disabled accounts
    if (user.status !== 'active') {
      await this.prisma.loginActivity.create({
        data: {
          userId: user.id,
          attemptedEmail: dto.email,
          status: 'failed',
          ipAddress,
          userAgent,
        },
      });
      throw new UnauthorizedException(
        'Account is inactive or suspended. Please contact your administrator.',
      );
    }

    // Verify password strictly using bcrypt hash comparison
    const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);

    if (!passwordMatch) {
      await this.prisma.loginActivity.create({
        data: {
          userId: user.id,
          attemptedEmail: dto.email,
          status: 'failed',
          ipAddress,
          userAgent,
        },
      });
      throw new UnauthorizedException(
        'Invalid login email address or password.',
      );
    }

    if (isPlatformContext) {
      throw new ForbiddenException(
        'Platform login context is disabled in ScholarB Academy.',
      );
    }

    const activeRoles = (user.userRoles
      .map((ur: any) => ur.role?.code?.toUpperCase())
      .filter(Boolean) as string[]).filter(
      (code) => code !== 'SUPER_ADMIN' && code !== 'PARENT',
    );

    if (activeRoles.length === 0) {
      throw new ForbiddenException(
        'Account has no active authorized portal role. Standalone Parent portal access has been retired.',
      );
    }

    // Exactly THREE primary portals in ScholarB Academy: ACADEMY_ADMIN, TEACHER, STUDENT.
    const requestedRole = dto.role ? dto.role.toUpperCase() : null;
    if (requestedRole === 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Super Admin portal is disabled in ScholarB Academy.',
      );
    }
    if (requestedRole === 'PARENT') {
      throw new ForbiddenException(
        'Standalone Parent portal access has been retired. Please use the Student portal or contact ScholarB Academy administration.',
      );
    }
    if (requestedRole && !activeRoles.includes(requestedRole)) {
      throw new ForbiddenException(
        `User is not authorized for role "${requestedRole}".`,
      );
    }

    const effectiveRole = requestedRole || activeRoles[0];

    // Generate token set with explicit token type claims
    const tokens = await this.generateTokens(
      user.id,
      user.email,
      user.academyId,
      effectiveRole,
    );

    // Store SHA-256 digest of refresh token (avoids bcrypt 72-byte JWT truncation)
    const hashedRefreshToken = this.hashToken(tokens.refreshToken);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          refreshToken: hashedRefreshToken,
          lastLoginAt: new Date(),
        },
      }),
      this.prisma.loginActivity.create({
        data: {
          userId: user.id,
          attemptedEmail: user.email,
          status: 'success',
          ipAddress,
          userAgent,
        },
      }),
    ]);

    return {
      tokens,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: effectiveRole,
        academyId: user.academyId,
        isDefaultPassword: user.isDefaultPassword,
      },
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken);

      if (!payload?.sub || payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid refresh session.');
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
            where: { deletedAt: null, role: { deletedAt: null } },
            include: { role: true },
          },
        },
      });

      if (!user || !user.refreshToken) {
        throw new UnauthorizedException('Invalid refresh session.');
      }

      // Compare SHA-256 digest in constant time
      const providedHash = this.hashToken(refreshToken);
      if (!this.safeCompareHex(providedHash, user.refreshToken)) {
        throw new UnauthorizedException('Invalid refresh session.');
      }

      // Re-derive roles from DB so revoked/downgraded roles take effect immediately
      const activeRoles = user.userRoles
        .map((ur: any) => ur.role?.code?.toUpperCase())
        .filter(Boolean) as string[];

      if (activeRoles.length === 0) {
        throw new UnauthorizedException('Account has no active assigned roles.');
      }

      const tokenRole = payload.role?.toUpperCase();
      const effectiveRole =
        tokenRole && activeRoles.includes(tokenRole)
          ? tokenRole
          : activeRoles[0];

      // Rotate both access and refresh tokens
      const tokens = await this.generateTokens(
        user.id,
        user.email,
        user.academyId,
        effectiveRole,
      );

      await this.prisma.user.update({
        where: { id: user.id },
        data: { refreshToken: this.hashToken(tokens.refreshToken) },
      });

      return tokens;
    } catch {
      throw new UnauthorizedException(
        'Refresh token session has expired or is invalid.',
      );
    }
  }

  async logout(userId: string) {
    await this.prisma.user.updateMany({
      where: { id: userId, deletedAt: null },
      data: { refreshToken: null },
    });
    return { success: true };
  }

  async getCurrentUser(userId: string, academyId: string, activeRole: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        academyId,
        deletedAt: null,
        status: 'active',
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        academyId: true,
        isDefaultPassword: true,
        isEmailVerified: true,
        avatarId: true,
        lastLoginAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account not found or inactive.');
    }

    return { ...user, role: activeRole };
  }

  async forgotPassword(academyId: string, email: string) {
    const genericResponse = {
      success: true,
      message: 'Recovery instructions dispatched if email is registered.',
    };

    if (academyId === 'platform' || academyId === 'platform-global') {
      return genericResponse;
    }

    const user = await this.prisma.user.findFirst({
      where: {
        academyId,
        email: email.trim().toLowerCase(),
        deletedAt: null,
        status: 'active',
      },
    });

    if (!user) {
      return genericResponse;
    }

    // Generate cryptographically secure reset token and store only its SHA-256 hash
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = this.hashToken(resetToken);
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: resetTokenHash,
        resetPasswordExpires: resetExpires,
      },
    });

    // Note: Email/OTP delivery integration is excluded from this task.
    // Raw reset token is intentionally neither returned in the API response nor logged.
    return genericResponse;
  }

  async resetPassword(academyId: string, dto: ResetPasswordDto) {
    if (!STRONG_PASSWORD_REGEX.test(dto.newPassword)) {
      throw new BadRequestException(
        'New password is not strong enough. It must contain at least 8 characters, including uppercase, lowercase, numbers, and special characters.',
      );
    }

    const tokenHash = this.hashToken(dto.token);

    const user = await this.prisma.user.findFirst({
      where: {
        academyId,
        resetPasswordToken: tokenHash,
        resetPasswordExpires: {
          gt: new Date(),
        },
        deletedAt: null,
        status: 'active',
      },
    });

    if (!user) {
      throw new BadRequestException(
        'Reset verification token is invalid or has expired.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        initialPassword: null,
        isDefaultPassword: false,
        refreshToken: null,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });

    return { success: true };
  }

  async verifyEmail(academyId: string, token: string) {
    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');
    const user = await this.prisma.user.findFirst({
      where: {
        academyId,
        verificationToken: hashedToken,
        deletedAt: null,
        status: 'active',
      },
    });

    if (!user) {
      throw new BadRequestException(
        'Verification token is invalid or expired.',
      );
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        isEmailVerified: true,
        verificationToken: null,
      },
    });

    return { success: true, message: 'Email address verified successfully.' };
  }

  private async generateTokens(
    userId: string,
    email: string,
    academyId: string,
    role: string,
  ) {
    const basePayload = { sub: userId, email, academyId, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { ...basePayload, type: 'access' },
        { expiresIn: '15m' },
      ),
      this.jwtService.signAsync(
        { ...basePayload, type: 'refresh' },
        { expiresIn: '7d' },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException(
        'New password and confirmation password do not match.',
      );
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, status: 'active' },
    });

    if (!user) {
      throw new BadRequestException('User account not found.');
    }

    const currentMatch = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );
    if (!currentMatch) {
      throw new BadRequestException(
        'The current password provided is incorrect.',
      );
    }

    if (!STRONG_PASSWORD_REGEX.test(dto.newPassword)) {
      throw new BadRequestException(
        'New password is not strong enough. It must contain at least 8 characters, including uppercase, lowercase, numbers, and special characters.',
      );
    }

    const newPasswordHash = await bcrypt.hash(dto.newPassword, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        initialPassword: null,
        refreshToken: null,
        isDefaultPassword: false,
      },
    });

    return { success: true, message: 'Password updated successfully.' };
  }
}
