import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { FinanceService } from '../../finance/finance.service';
import { RbacGuard } from './rbac.guard';

describe('ScholarB Security Regressions', () => {
  it('blocks Razorpay webhook bypass and fails closed without configured secret', async () => {
    const prev = process.env.RAZORPAY_WEBHOOK_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    const service = new FinanceService({} as any);

    await expect(
      service.verifyWebhook('a1', 'test-signature-bypass', { event: 'payment.captured' }, { event: 'payment.captured' } as any),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.verifyWebhook('a1', undefined, { event: 'payment.captured' }, { event: 'payment.captured' } as any),
    ).rejects.toThrow(BadRequestException);

    process.env.RAZORPAY_WEBHOOK_SECRET = 'scholarb_test_webhook_secret_key_12345';
    await expect(
      service.verifyWebhook('a1', 'test-signature-bypass', { event: 'payment.captured' }, { event: 'payment.captured' } as any),
    ).rejects.toThrow(BadRequestException);

    if (prev === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prev;
  });

  it('prevents a student from initializing payment for another student allocation', async () => {
    const prisma = {
      feeAllocation: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'fa1',
          studentId: 'other-student',
          totalAmount: { minus: () => ({}) },
          paidAmount: {},
          student: { id: 'other-student', userId: 'other-user-id' },
        }),
      },
    } as any;
    const service = new FinanceService(prisma);
    await expect(
      service.initializeTransaction(
        'a1',
        { feeAllocationId: 'fa1', amount: 100, paymentMethod: 'online', gatewayProvider: 'razorpay' } as any,
        { id: 'my-user-id', role: 'STUDENT' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects SUPER_ADMIN role in ScholarB RbacGuard', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as any;
    const guard = new RbacGuard(reflector, {} as any);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { id: 'u-super', academyId: 'a1', role: 'SUPER_ADMIN' },
          tenant: { id: 'a1', name: 'ScholarB Academy' },
        }),
      }),
    } as any;
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('rejects retired standalone PARENT role in ScholarB RbacGuard', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as any;
    const guard = new RbacGuard(reflector, {} as any);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { id: 'u-parent', academyId: 'a1', role: 'PARENT' },
          tenant: { id: 'a1', name: 'ScholarB Academy' },
        }),
      }),
    } as any;
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });
});
