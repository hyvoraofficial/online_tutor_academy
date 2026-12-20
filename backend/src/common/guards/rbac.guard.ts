import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PERMISSIONS_KEY,
  SUPER_ADMIN_ONLY_KEY,
} from '../decorators/permissions.decorator';

const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ['*'],
  ACADEMY_ADMIN: ['*'],
  TEACHER: [
    'materials:create',
    'materials:read',
    'materials:update',
    'materials:delete',
    'assignments:create',
    'assignments:read',
    'assignments:update',
    'assignments:delete',
    'assignments:manage',
    'submissions:grade',
    'submissions:read',
    'attendance:create',
    'attendance:read',
    'attendance:update',
    'exams:create',
    'exams:read',
    'exams:update',
    'exams:manage',
    'results:manage',
    'results:read',
    'students:read',
    'teachers:read',
    'courses:read',
    'batches:read',
    'schedules:read',
    'branches:read',
    'users:read',
    'live-classes:create',
    'live-classes:read',
    'live-classes:update',
    'live-classes:delete',
    'live-classes:manage',
    'recorded-classes:create',
    'recorded-classes:read',
    'recorded-classes:update',
    'recorded-classes:delete',
    'recorded-classes:manage',
    'live-exams:create',
    'live-exams:read',
    'live-exams:update',
    'live-exams:delete',
    'live-exams:manage',
    'question-bank:create',
    'question-bank:read',
    'question-bank:update',
    'question-bank:delete',
    'question-bank:manage',
  ],
  STUDENT: [
    'materials:read',
    'assignments:read',
    'submissions:submit',
    'attendance:read',
    'exams:read',
    'results:read',
    'courses:read',
    'batches:read',
    'branches:read',
    'payments:create',
    'payments:read',
    'live-classes:read',
    'recorded-classes:read',
    'live-exams:read',
  ],
};

@Injectable()
export class RbacGuard implements CanActivate {
  private readonly logger = new Logger(RbacGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isSuperAdminOnly = this.reflector.getAllAndOverride<boolean>(
      SUPER_ADMIN_ONLY_KEY,
      [context.getHandler(), context.getClass()],
    );

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.id) {
      throw new UnauthorizedException(
        'Authentication token missing or invalid session.',
      );
    }

    const isSuperAdmin = user.role === 'SUPER_ADMIN';

    // Platform-global context and @SuperAdminOnly() routes require verified SUPER_ADMIN
    const requestTenant = request.tenant;
    if (
      isSuperAdminOnly &&
      !isSuperAdmin
    ) {
      throw new ForbiddenException(
        'Access denied: platform super-administrator privileges required.',
      );
    }

    if (
      requestTenant &&
      (requestTenant.id === 'platform' ||
        requestTenant.id === 'platform-global') &&
      !isSuperAdmin
    ) {
      throw new ForbiddenException(
        'Access denied: platform tenant context requires SUPER_ADMIN role.',
      );
    }

    // Tenant Isolation Check: Non-SUPER_ADMIN must have a non-empty academyId matching the requested tenant
    if (!isSuperAdmin) {
      if (!user.academyId) {
        throw new ForbiddenException(
          'Access denied: user session is missing tenant membership.',
        );
      }
      if (
        requestTenant &&
        requestTenant.id !== 'platform' &&
        requestTenant.id !== 'platform-global' &&
        user.academyId !== requestTenant.id
      ) {
        throw new ForbiddenException(
          `Cross-tenant access forbidden: user does not belong to tenant "${requestTenant.name || requestTenant.id}".`,
        );
      }
    }

    // If no specific permissions required for route, allow authenticated user within their tenant
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    // Direct bypass for Super Admin, or Academy Admin within their own tenant
    if (isSuperAdmin || user.role === 'ACADEMY_ADMIN') {
      return true;
    }

    const defaultRolePerms = DEFAULT_ROLE_PERMISSIONS[user.role] || [];
    const userPermissionCodes = new Set<string>(defaultRolePerms);

    // Retrieve active custom roles and associated non-deleted permissions mapped to user within their tenant
    try {
      const userRoles = await this.prisma.userRole.findMany({
        where: {
          userId: user.id,
          academyId: user.academyId,
          deletedAt: null,
          role: { deletedAt: null },
        },
        include: {
          role: {
            include: {
              permissions: {
                where: { deletedAt: null },
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      });

      for (const mapping of userRoles) {
        const role = mapping.role;
        // Only system roles (academyId === null or exact match) grant admin bypass
        if (
          role.code === 'SUPER_ADMIN' &&
          role.academyId === null
        ) {
          return true;
        }
        if (
          role.code === 'ACADEMY_ADMIN' &&
          (role.academyId === null || role.academyId === user.academyId)
        ) {
          return true;
        }
        for (const rolePerm of role.permissions) {
          if (
            rolePerm.permission &&
            !rolePerm.deletedAt &&
            !rolePerm.permission.deletedAt
          ) {
            userPermissionCodes.add(rolePerm.permission.code);
          }
        }
      }
    } catch (e: any) {
      this.logger.error(
        `RBAC permission lookup failed for user ${user.id}: ${e?.message}`,
      );
      throw new ForbiddenException(
        'Unable to verify RBAC permissions. Access denied.',
      );
    }

    // Validate presence of all required permissions
    const hasClearance = requiredPermissions.every((perm) =>
      userPermissionCodes.has(perm),
    );

    if (!hasClearance) {
      throw new ForbiddenException(
        'Clearance level mismatch: user lacks required RBAC permissions.',
      );
    }

    return true;
  }
}
