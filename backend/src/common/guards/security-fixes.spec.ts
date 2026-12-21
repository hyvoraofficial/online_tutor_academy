import { UnauthorizedException, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { TenantGuard } from './tenant.guard';
import { RbacGuard } from './rbac.guard';
import { JwtStrategy } from '../../auth/strategies/jwt.strategy';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../../media/storage.service';
import { AuthService } from '../../auth/auth.service';
import { FinanceService } from '../../finance/finance.service';
import { ExamService } from '../../exam/exam.service';
import { MediaService } from '../../media/media.service';
import { NotificationService } from '../../notification/notification.service';
import { AnalyticsService } from '../../analytics/analytics.service';
import { TeacherService } from '../../teacher/teacher.service';
import { AccessLevel } from '../../media/dto/create-media-file.dto';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import configuration from '../../config/configuration';
import { PERMISSIONS_KEY, SUPER_ADMIN_ONLY_KEY } from '../decorators/permissions.decorator';

describe('Security Hardening Verification', () => {
  describe('configuration()', () => {
    const origSecret = process.env.JWT_SECRET;
    afterEach(() => {
      if (origSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = origSecret;
    });

    it('throws if JWT_SECRET is missing', () => {
      delete process.env.JWT_SECRET;
      expect(() => configuration()).toThrow(/JWT_SECRET/);
    });

    it('throws if JWT_SECRET is shorter than 32 characters', () => {
      process.env.JWT_SECRET = 'too-short';
      expect(() => configuration()).toThrow(/JWT_SECRET/);
    });

    it('loads config when JWT_SECRET is >= 32 characters', () => {
      process.env.JWT_SECRET = 'a'.repeat(32);
      expect(configuration().jwt.secret).toBe('a'.repeat(32));
    });
  });

  describe('JwtAuthGuard', () => {
    it('rejects requests with missing user even if Authorization header is present', () => {
      const guard = new JwtAuthGuard();
      expect(() => guard.handleRequest(null, null)).toThrow(UnauthorizedException);
    });

    it('returns authenticated user when Passport validates token', () => {
      const guard = new JwtAuthGuard();
      const user = { id: 'u1', academyId: 'a1', role: 'STUDENT' };
      expect(guard.handleRequest(null, user)).toBe(user);
    });
  });

  describe('JwtStrategy', () => {
    const mockConfig = {
      getOrThrow: jest.fn().mockReturnValue('x'.repeat(40)),
    } as unknown as ConfigService;

    it('rejects refresh tokens used as access tokens', async () => {
      const prisma = { user: { findFirst: jest.fn() } } as any;
      const strategy = new JwtStrategy(mockConfig, prisma);
      await expect(
        strategy.validate({
          sub: 'u1',
          email: 'a@b.com',
          academyId: 'a1',
          role: 'ACADEMY_ADMIN',
          type: 'refresh',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when user is not found or inactive (no mock admin fallback)', async () => {
      const prisma = { user: { findFirst: jest.fn().mockResolvedValue(null) } } as any;
      const strategy = new JwtStrategy(mockConfig, prisma);
      await expect(
        strategy.validate({
          sub: 'u-missing',
          email: 'admin@hyvora.com',
          academyId: 'a1',
          role: 'ACADEMY_ADMIN',
          type: 'access',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('derives role from active DB userRoles rather than trusting forged token role', async () => {
      const prisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'u1',
            email: 'student@hyvora.com',
            firstName: 'Stu',
            lastName: 'Dent',
            academyId: 'a1',
            status: 'active',
            userRoles: [{ role: { code: 'STUDENT' } }],
          }),
        },
      } as any;
      const strategy = new JwtStrategy(mockConfig, prisma);
      const session = await strategy.validate({
        sub: 'u1',
        email: 'student@hyvora.com',
        academyId: 'a1',
        role: 'ACADEMY_ADMIN',
        type: 'access',
      });
      expect(session.role).toBe('STUDENT');
    });
  });

  describe('TenantGuard', () => {
    const makeCtx = (req: any) =>
      ({
        switchToHttp: () => ({ getRequest: () => req }),
      }) as any;

    it('rejects missing subdomain header', async () => {
      const prisma = { academy: { findFirst: jest.fn() } } as any;
      const guard = new TenantGuard(prisma);
      await expect(
        guard.canActivate(makeCtx({ headers: {}, query: {} })),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects unknown subdomain instead of falling back to first active academy', async () => {
      const prisma = { academy: { findFirst: jest.fn().mockResolvedValue(null) } } as any;
      const guard = new TenantGuard(prisma);
      await expect(
        guard.canActivate(
          makeCtx({ headers: { 'x-academy-subdomain': 'nonexistent' }, query: {} }),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('resolves eduerp.hyvorademo.in header or Origin+eduerp to registered hyvora tenant', async () => {
      const hyvoraAcademy = { id: 'a-hyv', name: 'Hyvora Academy', subdomain: 'hyvora', status: 'active' };
      const findFirst = jest.fn().mockResolvedValue(hyvoraAcademy);
      const guard = new TenantGuard({ academy: { findFirst } } as any);

      // Case 1: Mapped Origin sending legacy X-Academy-Subdomain: eduerp
      const req1: any = {
        headers: {
          'x-academy-subdomain': 'eduerp',
          origin: 'https://eduerp.hyvorademo.in',
        },
        query: {},
      };
      await expect(guard.canActivate(makeCtx(req1))).resolves.toBe(true);
      expect(req1.tenant).toBe(hyvoraAcademy);
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ subdomain: 'hyvora' }, { domain: 'eduerp.hyvorademo.in' }],
            deletedAt: null,
          }),
        }),
      );

      // Case 2: Full mapped domain passed directly in X-Academy-Subdomain
      findFirst.mockClear();
      const req2: any = {
        headers: { 'x-academy-subdomain': 'eduerp.hyvorademo.in' },
        query: {},
      };
      await expect(guard.canActivate(makeCtx(req2))).resolves.toBe(true);
      expect(req2.tenant).toBe(hyvoraAcademy);
    });

    it('rejects X-Academy-Subdomain: eduerp when Origin is unmapped or spoofed', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const guard = new TenantGuard({ academy: { findFirst } } as any);
      const req: any = {
        headers: {
          'x-academy-subdomain': 'eduerp',
          origin: 'https://evil.example.com',
        },
        query: {},
      };
      await expect(guard.canActivate(makeCtx(req))).rejects.toThrow(NotFoundException);
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ subdomain: 'eduerp' }],
            deletedAt: null,
          }),
        }),
      );
    });

    it('supports configurable TENANT_DOMAIN_MAP for custom domains while preserving unknown tenant rejection', async () => {
      const orig = process.env.TENANT_DOMAIN_MAP;
      process.env.TENANT_DOMAIN_MAP = 'portal.acme.edu=acme';
      try {
        const acme = { id: 'a-acme', name: 'Acme Academy', subdomain: 'acme', status: 'active' };
        const findFirst = jest.fn().mockResolvedValueOnce(acme).mockResolvedValueOnce(null);
        const guard = new TenantGuard({ academy: { findFirst } } as any);

        const reqMapped: any = {
          headers: { host: 'portal.acme.edu' },
          query: {},
        };
        await expect(guard.canActivate(makeCtx(reqMapped))).resolves.toBe(true);
        expect(reqMapped.tenant).toBe(acme);

        const reqUnknown: any = {
          headers: { 'x-academy-subdomain': 'randomtenant', origin: 'https://randomtenant.hyvorademo.in' },
          query: {},
        };
        await expect(guard.canActivate(makeCtx(reqUnknown))).rejects.toThrow(NotFoundException);
      } finally {
        if (orig === undefined) delete process.env.TENANT_DOMAIN_MAP;
        else process.env.TENANT_DOMAIN_MAP = orig;
      }
    });

    it('rejects suspended academy tenants', async () => {
      const prisma = {
        academy: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'a-sus',
            name: 'Suspended Academy',
            subdomain: 'suspended',
            status: 'suspended',
          }),
        },
      } as any;
      const guard = new TenantGuard(prisma);
      await expect(
        guard.canActivate(
          makeCtx({ headers: { 'x-academy-subdomain': 'suspended' }, query: {} }),
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('RbacGuard', () => {
    const makeCtx = (req: any) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => req }),
      }) as any;

    it('blocks ACADEMY_ADMIN from @SuperAdminOnly() routes', async () => {
      const reflector = {
        getAllAndOverride: jest.fn((key: string) => {
          if (key === SUPER_ADMIN_ONLY_KEY) return true;
          if (key === PERMISSIONS_KEY) return ['academies:manage'];
          return undefined;
        }),
      } as unknown as Reflector;
      const prisma = { userRole: { findMany: jest.fn() } } as any;
      const guard = new RbacGuard(reflector, prisma);

      await expect(
        guard.canActivate(
          makeCtx({
            user: { id: 'u1', academyId: 'a1', role: 'ACADEMY_ADMIN' },
            tenant: { id: 'a1', name: 'A1' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks non-SUPER_ADMIN users from platform tenant context', async () => {
      const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
      const prisma = { userRole: { findMany: jest.fn() } } as any;
      const guard = new RbacGuard(reflector, prisma);

      await expect(
        guard.canActivate(
          makeCtx({
            user: { id: 'u1', academyId: 'a1', role: 'ACADEMY_ADMIN' },
            tenant: { id: 'platform', name: 'HYVORA Platform' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks cross-tenant access', async () => {
      const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
      const prisma = { userRole: { findMany: jest.fn() } } as any;
      const guard = new RbacGuard(reflector, prisma);

      await expect(
        guard.canActivate(
          makeCtx({
            user: { id: 'u1', academyId: 'a1', role: 'TEACHER' },
            tenant: { id: 'a2', name: 'Other Academy' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('denies STUDENT users users:read and fees:manage', async () => {
      const reflector = {
        getAllAndOverride: jest.fn((key: string) =>
          key === PERMISSIONS_KEY ? ['fees:manage'] : undefined,
        ),
      } as unknown as Reflector;
      const prisma = { userRole: { findMany: jest.fn().mockResolvedValue([]) } } as any;
      const guard = new RbacGuard(reflector, prisma);

      await expect(
        guard.canActivate(
          makeCtx({
            user: { id: 'u1', academyId: 'a1', role: 'STUDENT' },
            tenant: { id: 'a1', name: 'A1' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('fails closed when RBAC DB lookup throws', async () => {
      const reflector = {
        getAllAndOverride: jest.fn((key: string) =>
          key === PERMISSIONS_KEY ? ['custom:perm'] : undefined,
        ),
      } as unknown as Reflector;
      const prisma = {
        userRole: { findMany: jest.fn().mockRejectedValue(new Error('DB down')) },
      } as any;
      const guard = new RbacGuard(reflector, prisma);

      await expect(
        guard.canActivate(
          makeCtx({
            user: { id: 'u1', academyId: 'a1', role: 'TEACHER' },
            tenant: { id: 'a1', name: 'A1' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('StorageService', () => {
    const origUrl = process.env.SUPABASE_URL;
    const origKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    afterEach(() => {
      if (origUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = origUrl;
      if (origKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      else process.env.SUPABASE_SERVICE_ROLE_KEY = origKey;
    });

    it('does not initialize with hardcoded fallback URL/dummy key when env vars are missing', () => {
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      const storage = new StorageService();
      expect(storage.getClient()).toBeNull();
      expect(storage.getBaseUrl()).toBeNull();
    });

    it('returns null instead of a public URL fallback when signing without configuration', async () => {
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      const storage = new StorageService();
      await expect(
        storage.createSignedUrl('study-materials', 'academy1/secret.pdf'),
      ).resolves.toBeNull();
    });
  });

  describe('AuthService hardening', () => {
    it('rejects hardcoded universal backdoor passwords', async () => {
      const realHash = await bcrypt.hash('RealStrongPass!1', 4);
      const prisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'u1',
            academyId: 'a1',
            email: 'user@hyvora.com',
            passwordHash: realHash,
            initialPassword: 'admin',
            status: 'active',
            userRoles: [{ role: { code: 'TEACHER' } }],
          }),
        },
        loginActivity: { create: jest.fn().mockResolvedValue({}) },
      } as any;
      const jwt = { signAsync: jest.fn(), verify: jest.fn() } as any;
      const service = new AuthService(prisma, jwt);

      await expect(
        service.authenticate('a1', { email: 'user@hyvora.com', password: 'admin' } as any),
      ).rejects.toThrow(UnauthorizedException);

      await expect(
        service.authenticate('a1', { email: 'user@hyvora.com', password: 'AdminPassword123!' } as any),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects inactive/suspended user accounts', async () => {
      const prisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'u1',
            academyId: 'a1',
            email: 'suspended@hyvora.com',
            passwordHash: 'hash',
            status: 'suspended',
            userRoles: [{ role: { code: 'STUDENT' } }],
          }),
        },
        loginActivity: { create: jest.fn().mockResolvedValue({}) },
      } as any;
      const service = new AuthService(prisma, {} as any);

      await expect(
        service.authenticate('a1', { email: 'suspended@hyvora.com', password: 'any' } as any),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects non-SUPER_ADMIN login in platform context', async () => {
      const realHash = await bcrypt.hash('ValidPass!1', 4);
      const prisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'u1',
            academyId: 'a1',
            email: 'admin@a1.com',
            passwordHash: realHash,
            status: 'active',
            userRoles: [{ role: { code: 'ACADEMY_ADMIN' } }],
          }),
        },
        loginActivity: { create: jest.fn().mockResolvedValue({}) },
      } as any;
      const service = new AuthService(prisma, {} as any);

      await expect(
        service.authenticate('platform', { email: 'admin@a1.com', password: 'ValidPass!1' } as any),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('does not leak resetTokenSimulation in forgotPassword and stores SHA-256 hash', async () => {
      const updateMock = jest.fn().mockResolvedValue({});
      const prisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({ id: 'u1', email: 'u@a.com' }),
          update: updateMock,
        },
      } as any;
      const service = new AuthService(prisma, {} as any);
      const res: any = await service.forgotPassword('a1', 'u@a.com');
      expect(res.resetTokenSimulation).toBeUndefined();
      expect(updateMock).toHaveBeenCalledTimes(1);
      const storedToken = updateMock.mock.calls[0][0].data.resetPasswordToken;
      expect(storedToken).toMatch(/^[a-f0-9]{64}$/);
    });

    it('rejects refresh when token digest does not match stored SHA-256', async () => {
      const goodHash = crypto.createHash('sha256').update('real-token').digest('hex');
      const prisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'u1',
            academyId: 'a1',
            status: 'active',
            refreshToken: goodHash,
            userRoles: [{ role: { code: 'STUDENT' } }],
          }),
        },
      } as any;
      const jwt = {
        verify: jest.fn().mockReturnValue({ sub: 'u1', academyId: 'a1', type: 'refresh' }),
      } as any;
      const service = new AuthService(prisma, jwt);
      await expect(service.refresh('tampered-token')).rejects.toThrow(UnauthorizedException);
    });

    it('supports username local-part and tenant-scoped admin alias login with strict bcrypt verification', async () => {
      const realHash = await bcrypt.hash('StrongAdmin!2026', 4);
      const adminUser = {
        id: 'u-admin',
        academyId: 'a-hyvora',
        email: 'hyvora.official@gmail.com',
        firstName: 'Hyvora',
        lastName: 'Admin',
        passwordHash: realHash,
        status: 'active',
        isDefaultPassword: false,
        userRoles: [{ role: { code: 'ACADEMY_ADMIN' } }],
      };

      const prisma = {
        user: {
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest
            .fn()
            // local-part lookup for "admin" returns none
            .mockResolvedValueOnce([])
            // tenant-scoped ACADEMY_ADMIN alias returns real admin
            .mockResolvedValueOnce([adminUser])
            // wrong password check
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([adminUser])
            // local-part lookup for "hyvora.official" returns real admin
            .mockResolvedValueOnce([adminUser]),
          update: jest.fn().mockResolvedValue({}),
        },
        teacher: { findFirst: jest.fn().mockResolvedValue(null) },
        student: { findFirst: jest.fn().mockResolvedValue(null) },
        loginActivity: { create: jest.fn().mockResolvedValue({}) },
        $transaction: jest.fn().mockResolvedValue([]),
      } as any;
      const jwt = {
        signAsync: jest.fn().mockResolvedValue('signed-jwt'),
      } as any;
      const service = new AuthService(prisma, jwt);

      const res1 = await service.authenticate('a-hyvora', {
        email: 'admin',
        password: 'StrongAdmin!2026',
        role: 'ACADEMY_ADMIN',
      } as any);
      expect(res1.user.email).toBe('hyvora.official@gmail.com');
      expect(res1.user.role).toBe('ACADEMY_ADMIN');

      // Wrong password via "admin" alias must still fail
      await expect(
        service.authenticate('a-hyvora', {
          email: 'admin',
          password: 'wrong-password',
          role: 'ACADEMY_ADMIN',
        } as any),
      ).rejects.toThrow(UnauthorizedException);

      // Email local-part username ("hyvora.official") succeeds within same academy
      const res2 = await service.authenticate('a-hyvora', {
        email: 'hyvora.official',
        password: 'StrongAdmin!2026',
        role: 'ACADEMY_ADMIN',
      } as any);
      expect(res2.user.email).toBe('hyvora.official@gmail.com');
    });
  });

  describe('FinanceService offline & ownership hardening', () => {
    it('blocks student from viewing another student fee allocation', async () => {
      const prisma = {
        feeAllocation: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'fa1',
            academyId: 'a1',
            student: { userId: 'other-user' },
          }),
        },
      } as any;
      const service = new FinanceService(prisma);
      await expect(
        service.findOneAllocation('a1', 'fa1', { id: 'student-1', role: 'STUDENT' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects offline payment exceeding locked remaining balance', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            id: 'fa1',
            total_amount: new Prisma.Decimal(1000),
            paid_amount: new Prisma.Decimal(800),
            status: 'partially_paid',
          },
        ]),
        payment: { create: jest.fn() },
        feeAllocation: { update: jest.fn() },
      };
      const prisma = {
        $transaction: jest.fn((fn: any) => fn(tx)),
      } as any;
      const service = new FinanceService(prisma);
      await expect(
        service.recordOfflinePayment('a1', 'admin-1', {
          feeAllocationId: 'fa1',
          amountPaid: 500,
          paymentMode: 'cash',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(tx.payment.create).not.toHaveBeenCalled();
    });
  });

  describe('ExamService report card hardening', () => {
    it('blocks student from viewing another student report card', async () => {
      const prisma = {
        student: {
          findFirst: jest.fn().mockResolvedValue({
            id: 's-other',
            userId: 'other-user',
            academyId: 'a1',
            attendanceRecords: [],
            user: { firstName: 'A', lastName: 'B', email: 'a@b.com' },
            academy: { id: 'a1', name: 'Ac', subdomain: 'ac' },
          }),
        },
      } as any;
      const service = new ExamService(prisma);
      await expect(
        service.getStudentReportCard('a1', 's-other', undefined, { id: 'me', role: 'STUDENT' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns NO_RESULTS instead of fabricated mock grades when no exam results exist', async () => {
      const prisma = {
        student: {
          findFirst: jest.fn().mockResolvedValue({
            id: 's1',
            userId: 'u1',
            academyId: 'a1',
            admissionNumber: 'ADM1',
            attendanceRecords: [],
            user: { firstName: 'Test', lastName: 'Student', email: 't@s.com' },
            academy: { id: 'a1', name: 'Ac', subdomain: 'ac' },
            course: { name: 'Math', code: 'M1', subjects: [{ name: 'Algebra', code: 'ALG' }] },
            batch: { name: 'B1', code: 'B1' },
            branch: { name: 'HQ', code: 'HQ' },
          }),
        },
        examResult: { findMany: jest.fn().mockResolvedValue([]) },
      } as any;
      const service = new ExamService(prisma);
      const card = await service.getStudentReportCard('a1', 's1', undefined, { id: 'u1', role: 'STUDENT' });
      expect(card.academicSummary.resultStatus).toBe('NO_RESULTS');
      expect(card.academicSummary.attendancePercentage).toBe(0);
      expect(card.reportDetails).toHaveLength(0);
    });
  });

  describe('MediaService hardening', () => {
    it('rejects mismatched MIME type and extension', async () => {
      const service = new MediaService({} as any, {} as any);
      await expect(
        service.generatePresignedUploadUrl('a1', 'u1', {
          originalFilename: 'shell.pdf',
          mimeType: 'text/html',
          fileSize: 100,
          accessLevel: AccessLevel.PRIVATE,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('blocks non-owner student from downloading private media file', async () => {
      const prisma = {
        mediaFile: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'm1',
            academyId: 'a1',
            accessLevel: 'private',
            uploadedBy: 'other-user',
            storagePath: 'a1/media/secret.pdf',
            bucketName: 'study-materials',
          }),
        },
      } as any;
      const service = new MediaService(prisma, {} as any);
      await expect(
        service.generateSignedDownloadUrl('a1', 'm1', { id: 'student-1', role: 'STUDENT' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('deletes object from storage when deleting media file', async () => {
      const prisma = {
        mediaFile: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'm1',
            academyId: 'a1',
            bucketName: 'study-materials',
            storagePath: 'a1/media/file.pdf',
          }),
          update: jest.fn().mockResolvedValue({}),
        },
      } as any;
      const storage = { deleteFile: jest.fn().mockResolvedValue(true) } as any;
      const service = new MediaService(prisma, storage);
      const res = await service.deleteFile('a1', 'm1');
      expect(storage.deleteFile).toHaveBeenCalledWith('study-materials', 'a1/media/file.pdf');
      expect(res.storageDeleted).toBe(true);
    });
  });

  describe('NotificationService, AnalyticsService & TeacherService hardening', () => {
    it('scopes markAsRead to caller userId', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const prisma = { notification: { findFirst } } as any;
      const service = new NotificationService(prisma);
      await expect(service.markAsRead('a1', 'caller-1', 'n-other')).rejects.toThrow(NotFoundException);
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'n-other', academyId: 'a1', userId: 'caller-1', deletedAt: null } }),
      );
    });

    it('uses matching sentinel UUID for DashboardCache lookup and returns 0 attendance when empty', async () => {
      const findFirstCache = jest.fn().mockResolvedValue(null);
      const prisma = {
        dashboardCache: { findFirst: findFirstCache, upsert: jest.fn().mockResolvedValue({}) },
        student: { count: jest.fn().mockResolvedValue(0) },
        teacher: { count: jest.fn().mockResolvedValue(0) },
        batch: { count: jest.fn().mockResolvedValue(0) },
        payment: { aggregate: jest.fn().mockResolvedValue({ _sum: { amountPaid: null } }) },
        attendanceRecord: {
          aggregate: jest.fn().mockResolvedValue({ _count: { id: 0 } }),
          count: jest.fn().mockResolvedValue(0),
        },
      } as any;
      const service = new AnalyticsService(prisma);
      const res: any = await service.getDashboardStats('a1', {});
      expect(findFirstCache.mock.calls[0][0].where.dimensionId).toBe(
        '00000000-0000-0000-0000-000000000000',
      );
      expect(res.overall.averageAttendanceRate).toBe(0);
    });

    it('blocks teacher from reading another teacher salary and never auto-creates teacher profile', async () => {
      const prisma = {
        teacher: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({ id: 't2', userId: 'other-user', salaryStructure: { base: 50000 } })
            .mockResolvedValueOnce(null),
          create: jest.fn(),
        },
      } as any;
      const service = new TeacherService(prisma);
      await expect(
        service.getSalary('a1', 't2', { id: 't1-user', role: 'TEACHER' }),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.findOneByUser('a1', 'random-student')).rejects.toThrow(NotFoundException);
      expect(prisma.teacher.create).not.toHaveBeenCalled();
    });
  });
});
