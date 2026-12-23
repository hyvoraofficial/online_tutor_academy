import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { serializeBigInt, groupTotalsByCurrency } from '../common/utils/money.util';

@Injectable()
export class PackagesService {
  constructor(private readonly prisma: PrismaService) {}

  async listPackages(academyId: string) {
    const pkgs = await this.prisma.tutoringPackage.findMany({
      where: { academyId, deletedAt: null },
      include: { prices: { where: { isActive: true } }, _count: { select: { studentPackages: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return serializeBigInt(pkgs);
  }

  async createPackage(academyId: string, dto: any) {
    const includedMinutes = Math.round(Number(dto.includedMinutes));
    if (!Number.isInteger(includedMinutes) || includedMinutes <= 0) {
      throw new BadRequestException('includedMinutes must be a positive integer.');
    }
    const pkg = await this.prisma.tutoringPackage.create({
      data: {
        academyId,
        name: dto.name,
        code: String(dto.code).toUpperCase().trim(),
        description: dto.description || null,
        packageType: dto.packageType || 'hourly',
        eligibleSubjectIds: Array.isArray(dto.eligibleSubjectIds) ? dto.eligibleSubjectIds : [],
        includedMinutes,
        includedSessions: dto.includedSessions ? Number(dto.includedSessions) : null,
        defaultSessionMins: Number(dto.defaultSessionMins) || 60,
        validityDays: Number(dto.validityDays) || 90,
        allowPartialMinutes: dto.allowPartialMinutes ?? true,
        allowCarryForward: dto.allowCarryForward ?? false,
        allowOverdraft: dto.allowOverdraft ?? false,
        cancellationPolicy: dto.cancellationPolicy || null,
        refundPolicy: dto.refundPolicy || null,
        renewalPolicy: dto.renewalPolicy || null,
        prices: dto.prices?.length
          ? {
              create: dto.prices.map((p: any) => ({
                currency: String(p.currency || 'USD').toUpperCase(),
                amountMinor: BigInt(Math.round(Number(p.amountMinor))),
                taxRateBps: Number(p.taxRateBps) || 0,
                isDefault: Boolean(p.isDefault),
              })),
            }
          : undefined,
      },
      include: { prices: true },
    });
    return serializeBigInt(pkg);
  }

  /**
   * Assign/purchase a package for a student and atomically create:
   * StudentPackage + CreditAccount + PURCHASE CreditTransaction + Invoice.
   */
  async enrollStudentPackage(
    academyId: string,
    dto: {
      studentId: string;
      packageId: string;
      currency: string;
      discountMinor?: number;
      isSimulated?: boolean;
    },
    actorId?: string,
  ) {
    const [student, pkg] = await Promise.all([
      this.prisma.student.findFirst({
        where: { id: dto.studentId, academyId, deletedAt: null },
        include: { parentLinks: { where: { isPrimary: true, status: 'active', deletedAt: null }, take: 1 } },
      }),
      this.prisma.tutoringPackage.findFirst({
        where: { id: dto.packageId, academyId, deletedAt: null },
        include: { prices: { where: { isActive: true } } },
      }),
    ]);
    if (!student || !pkg) throw new NotFoundException('Student or tutoring package not found.');

    const currency = String(dto.currency || 'USD').toUpperCase();
    const price = pkg.prices.find((p) => p.currency === currency) || pkg.prices.find((p) => p.isDefault);
    if (!price) {
      throw new BadRequestException(`No active price configured for currency ${currency}.`);
    }

    const subtotalMinor = price.amountMinor;
    const discountMinor = BigInt(Math.max(0, Math.round(Number(dto.discountMinor || 0))));
    const taxableMinor = subtotalMinor > discountMinor ? subtotalMinor - discountMinor : 0n;
    const taxMinor = (taxableMinor * BigInt(price.taxRateBps) + 5000n) / 10000n;
    const totalMinor = taxableMinor + taxMinor;

    const expiresAt = new Date(Date.now() + pkg.validityDays * 24 * 3600 * 1000);
    const invNo = `INV-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const idempKey = `pkg-purchase-${student.id}-${pkg.id}-${crypto.randomUUID()}`;

    const isSimulated = Boolean(dto.isSimulated);
    if (isSimulated && process.env.APP_MODE === 'production') {
      throw new ForbiddenException('Simulated package purchases are disabled in production mode.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const sp = await tx.studentPackage.create({
        data: {
          academyId,
          studentId: student.id,
          packageId: pkg.id,
          purchasedMinutes: pkg.includedMinutes,
          consumedMinutes: 0,
          remainingMinutes: pkg.includedMinutes,
          currency: price.currency,
          purchaseAmountMinor: totalMinor,
          activatedAt: new Date(),
          expiresAt,
          status: 'active',
        },
      });

      const account = await tx.creditAccount.create({
        data: {
          academyId,
          studentId: student.id,
          studentPackageId: sp.id,
          balanceMinutes: pkg.includedMinutes,
          allowOverdraft: pkg.allowOverdraft,
        },
      });

      await tx.creditTransaction.create({
        data: {
          academyId,
          creditAccountId: account.id,
          transactionType: 'PURCHASE',
          minutesDelta: pkg.includedMinutes,
          balanceAfter: pkg.includedMinutes,
          idempotencyKey: idempKey,
          reason: `Package purchased: ${pkg.name} (${pkg.includedMinutes} min)`,
          createdById: actorId || null,
        },
      });

      const invoice = await tx.invoice.create({
        data: {
          academyId,
          invoiceNumber: invNo,
          studentId: student.id,
          parentProfileId: student.parentLinks[0]?.parentProfileId || null,
          studentPackageId: sp.id,
          currency: price.currency,
          subtotalMinor,
          taxMinor,
          discountMinor,
          totalMinor,
          paidMinor: 0n,
          status: 'issued',
          dueDate: new Date(Date.now() + 7 * 24 * 3600 * 1000),
          isSimulated,
          items: {
            create: [
              {
                description: `${pkg.name} (${pkg.includedMinutes} tutoring minutes)`,
                quantity: 1,
                unitAmountMinor: subtotalMinor,
                totalAmountMinor: subtotalMinor,
              },
            ],
          },
        },
        include: { items: true },
      });

      return { studentPackage: sp, creditAccount: account, invoice };
    });

    return serializeBigInt(result);
  }

  async listStudentPackages(academyId: string, filters: { studentId?: string; status?: string }, user: any) {
    let scopedStudentId = filters.studentId;
    if (user.role === 'STUDENT') {
      const std = await this.prisma.student.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!std) return [];
      scopedStudentId = std.id;
    } else if (user.role === 'PARENT') {
      if (!scopedStudentId) return [];
      const link = await this.prisma.parentStudentLink.findFirst({
        where: { academyId, studentId: scopedStudentId, status: 'active', isVerified: true, deletedAt: null, parent: { userId: user.id } },
      });
      if (!link) throw new ForbiddenException('Not authorized to view this student package.');
    }

    const rows = await this.prisma.studentPackage.findMany({
      where: {
        academyId,
        deletedAt: null,
        ...(scopedStudentId ? { studentId: scopedStudentId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      include: {
        package: { select: { id: true, name: true, code: true, packageType: true } },
        student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        creditAccount: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    return serializeBigInt(rows);
  }

  async getCreditLedger(academyId: string, creditAccountId: string) {
    const account = await this.prisma.creditAccount.findFirst({
      where: { id: creditAccountId, academyId },
      include: {
        studentPackage: { include: { package: true } },
        transactions: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!account) throw new NotFoundException('Credit account not found.');
    const ledgerSum = account.transactions.reduce((acc, t) => acc + t.minutesDelta, 0);
    return serializeBigInt({
      account,
      reconciled: ledgerSum === account.balanceMinutes,
      ledgerSumMinutes: ledgerSum,
    });
  }

  async adjustCredits(
    academyId: string,
    creditAccountId: string,
    dto: { minutesDelta: number; reason: string; idempotencyKey: string },
    actorId: string,
  ) {
    const delta = Math.trunc(Number(dto.minutesDelta));
    if (!Number.isInteger(delta) || delta === 0) {
      throw new BadRequestException('minutesDelta must be a non-zero integer (in minutes).');
    }
    if (!dto.idempotencyKey?.trim()) {
      throw new BadRequestException('idempotencyKey is required for credit adjustments.');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.creditTransaction.findUnique({
        where: { idempotencyKey: dto.idempotencyKey.trim() },
      });
      if (existing) return existing;

      const account = await tx.creditAccount.findFirst({
        where: { id: creditAccountId, academyId },
      });
      if (!account) throw new NotFoundException('Credit account not found.');

      const nextBalance = account.balanceMinutes + delta;
      if (nextBalance < 0 && !account.allowOverdraft) {
        throw new BadRequestException(
          `Adjustment would result in negative balance (${nextBalance} min), which is blocked by package policy.`,
        );
      }

      await tx.creditAccount.update({
        where: { id: account.id },
        data: { balanceMinutes: nextBalance },
      });
      await tx.studentPackage.update({
        where: { id: account.studentPackageId },
        data: {
          remainingMinutes: nextBalance,
          consumedMinutes: delta < 0 ? { increment: Math.abs(delta) } : undefined,
        },
      });
      const entry = await tx.creditTransaction.create({
        data: {
          academyId,
          creditAccountId: account.id,
          transactionType: delta > 0 ? 'MANUAL_ADJUSTMENT_ADD' : 'MANUAL_ADJUSTMENT_DEDUCT',
          minutesDelta: delta,
          balanceAfter: nextBalance,
          idempotencyKey: dto.idempotencyKey.trim(),
          reason: dto.reason,
          createdById: actorId,
          approvedById: actorId,
        },
      });
      await tx.auditLog.create({
        data: {
          academyId,
          actorId,
          action: 'CREDIT_MANUAL_ADJUSTMENT',
          entityType: 'credit_account',
          entityId: account.id,
          changes: { minutesDelta: delta, balanceAfter: nextBalance, reason: dto.reason },
        },
      });
      return entry;
    });
  }

  async listInvoices(academyId: string, filters: { studentId?: string; status?: string }, user: any) {
    let scopedStudentId = filters.studentId;
    if (user.role === 'STUDENT') {
      const std = await this.prisma.student.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!std) return { items: [], totalsByCurrency: {} };
      scopedStudentId = std.id;
    } else if (user.role === 'PARENT') {
      if (!scopedStudentId) return { items: [], totalsByCurrency: {} };
      const link = await this.prisma.parentStudentLink.findFirst({
        where: { academyId, studentId: scopedStudentId, status: 'active', isVerified: true, deletedAt: null, parent: { userId: user.id } },
      });
      if (!link) throw new ForbiddenException('Not authorized to view invoices for this student.');
    }

    const items = await this.prisma.invoice.findMany({
      where: {
        academyId,
        ...(scopedStudentId ? { studentId: scopedStudentId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      include: {
        items: true,
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
        refunds: true,
      },
      orderBy: { issuedAt: 'desc' },
      take: 150,
    });

    return serializeBigInt({
      items,
      totalsByCurrency: groupTotalsByCurrency(items, (i) => i.totalMinor),
      collectedByCurrency: groupTotalsByCurrency(items, (i) => i.paidMinor),
    });
  }

  async recordInvoicePayment(
    academyId: string,
    invoiceId: string,
    dto: { amountMinor: number; referenceNo?: string; isSimulated?: boolean },
    actorId: string,
  ) {
    const amount = BigInt(Math.round(Number(dto.amountMinor)));
    if (amount <= 0n) throw new BadRequestException('Payment amount must be positive.');
    if (dto.isSimulated && process.env.APP_MODE === 'production') {
      throw new ForbiddenException('Simulated payments are blocked in production mode.');
    }

    return this.prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.findFirst({ where: { id: invoiceId, academyId } });
      if (!inv) throw new NotFoundException('Invoice not found.');
      const nextPaid = inv.paidMinor + amount;
      if (nextPaid > inv.totalMinor) {
        throw new BadRequestException('Payment amount exceeds remaining invoice balance.');
      }
      const nextStatus = nextPaid === inv.totalMinor ? 'paid' : 'partial';
      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: { paidMinor: nextPaid, status: nextStatus },
      });
      await tx.auditLog.create({
        data: {
          academyId,
          actorId,
          action: dto.isSimulated ? 'INVOICE_PAYMENT_SIMULATED' : 'INVOICE_PAYMENT_RECORDED',
          entityType: 'invoice',
          entityId: invoiceId,
          changes: { amountMinor: amount.toString(), currency: inv.currency, status: nextStatus, referenceNo: dto.referenceNo || null },
        },
      });
      return serializeBigInt(updated);
    });
  }

  async requestRefund(academyId: string, invoiceId: string, dto: { amountMinor: number; reason: string }, actorId: string) {
    const amount = BigInt(Math.round(Number(dto.amountMinor)));
    const inv = await this.prisma.invoice.findFirst({ where: { id: invoiceId, academyId } });
    if (!inv) throw new NotFoundException('Invoice not found.');
    if (amount <= 0n || amount > inv.paidMinor) {
      throw new BadRequestException('Refund amount must be positive and cannot exceed paid amount.');
    }
    const refund = await this.prisma.refund.create({
      data: {
        academyId,
        invoiceId,
        amountMinor: amount,
        currency: inv.currency,
        reason: dto.reason,
        status: 'requested',
        requestedById: actorId,
        isSimulated: process.env.APP_MODE === 'demo',
      },
    });
    return serializeBigInt(refund);
  }
}
