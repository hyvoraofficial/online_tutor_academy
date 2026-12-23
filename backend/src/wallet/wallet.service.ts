import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { WalletPolicyService } from './wallet-policy.service';
import { serializeBigInt, buildSafeCsv } from '../common/utils/money.util';

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly policyService: WalletPolicyService,
  ) {}

  /**
   * Atomically ensure a student has exactly one ACTIVE closed-loop wallet
   * and linked LedgerAccount for the requested currency (default INR).
   * Idempotent: safe to call repeatedly or during student creation / backfill.
   */
  async ensureWalletForStudentTx(
    tx: any,
    academyId: string,
    studentId: string,
    currency = 'INR',
    actorId?: string,
  ) {
    const cur = currency.toUpperCase();
    const existing = await tx.wallet.findUnique({
      where: { uq_wallet_student_currency: { studentId, currency: cur } },
    });
    if (existing) return { wallet: existing, created: false };

    const code = `WALLET_${studentId.replace(/-/g, '').slice(0, 12).toUpperCase()}_${cur}`;
    let ledgerAccount = await tx.ledgerAccount.findFirst({
      where: { academyId, code },
    });
    if (!ledgerAccount) {
      ledgerAccount = await tx.ledgerAccount.create({
        data: {
          academyId,
          code,
          name: `Student Wallet Entitlement (${cur})`,
          accountType: 'STUDENT_WALLET',
          normalBalance: 'CREDIT',
          currency: cur,
          balanceMinor: 0n,
          referenceType: 'student',
          referenceId: studentId,
        },
      });
    }

    const wallet = await tx.wallet.create({
      data: {
        academyId,
        studentId,
        ledgerAccountId: ledgerAccount.id,
        currency: cur,
        availableBalanceMinor: 0n,
        reservedBalanceMinor: 0n,
        status: 'ACTIVE',
      },
    });

    await tx.auditLog.create({
      data: {
        academyId,
        actorId: actorId || null,
        action: 'WALLET_CREATED',
        entityType: 'wallet',
        entityId: wallet.id,
        changes: { studentId, currency: cur, status: 'ACTIVE' },
      },
    });

    await tx.transactionalOutboxEvent.create({
      data: {
        academyId,
        eventType: 'WALLET_CREATED',
        entityType: 'wallet',
        entityId: wallet.id,
        payload: { studentId, walletId: wallet.id, currency: cur },
      },
    });

    return { wallet, created: true };
  }

  async ensureWalletForStudent(academyId: string, studentId: string, currency = 'INR', actorId?: string) {
    return this.prisma.$transaction((tx) =>
      this.ensureWalletForStudentTx(tx, academyId, studentId, currency, actorId),
    );
  }

  /** Idempotent backfill creating wallets for all existing students without touching academic/financial rows. */
  async backfillAllStudentWallets(academyId: string, currency = 'INR', actorId?: string) {
    const students = await this.prisma.student.findMany({
      where: { academyId, deletedAt: null },
      select: { id: true },
    });
    let createdCount = 0;
    let existingCount = 0;
    for (const s of students) {
      const res = await this.ensureWalletForStudent(academyId, s.id, currency, actorId);
      if (res.created) createdCount++;
      else existingCount++;
    }
    return { totalStudents: students.length, createdCount, existingCount };
  }

  async getStudentWalletByUser(academyId: string, userId: string, currency = 'INR') {
    const student = await this.prisma.student.findFirst({
      where: { academyId, userId, deletedAt: null },
    });
    if (!student) throw new NotFoundException('Student profile not found.');
    const { wallet } = await this.ensureWalletForStudent(academyId, student.id, currency);
    return this.getWalletDetail(academyId, wallet.id);
  }

  async getWalletDetail(academyId: string, walletId: string) {
    const wallet = await this.prisma.wallet.findFirst({
      where: { id: walletId, academyId },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        fundingLots: {
          include: {
            program: {
              include: { sponsor: { select: { id: true, name: true, code: true } }, spendingPolicy: true },
            },
          },
          orderBy: [{ expiresAt: 'asc' }, { allocatedAt: 'asc' }],
        },
        holds: { where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!wallet) throw new NotFoundException('Wallet not found.');

    const now = Date.now();
    const soonMs = now + 30 * 86400 * 1000;
    const expiringSoonMinor = wallet.fundingLots
      .filter((l) => l.status === 'ACTIVE' && l.expiresAt && l.expiresAt.getTime() <= soonMs && l.expiresAt.getTime() > now)
      .reduce((a, l) => a + l.remainingAmountMinor, 0n);

    return serializeBigInt({
      ...wallet,
      totalEntitlementMinor: wallet.availableBalanceMinor + wallet.reservedBalanceMinor,
      expiringSoonMinor,
    });
  }

  async getWalletTransactions(academyId: string, walletId: string, limit = 100) {
    const wallet = await this.prisma.wallet.findFirst({ where: { id: walletId, academyId } });
    if (!wallet) throw new NotFoundException('Wallet not found.');

    const entries = await this.prisma.ledgerEntry.findMany({
      where: { accountId: wallet.ledgerAccountId },
      include: { transaction: true },
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Math.max(1, limit)),
    });

    return serializeBigInt(
      entries.map((e) => ({
        id: e.id,
        journalNumber: e.transaction.journalNumber,
        transactionType: e.transaction.transactionType,
        entryType: e.entryType,
        direction: e.entryType === 'CREDIT' ? 'IN' : 'OUT',
        amountMinor: e.amountMinor,
        currency: e.currency,
        description: e.transaction.description,
        businessRefType: e.transaction.businessRefType,
        businessRefId: e.transaction.businessRefId,
        isSimulated: e.transaction.isSimulated,
        postedAt: e.transaction.postedAt,
      })),
    );
  }

  async getEligibleBalanceForProduct(academyId: string, userId: string, productId: string) {
    const student = await this.prisma.student.findFirst({ where: { academyId, userId, deletedAt: null } });
    if (!student) throw new NotFoundException('Student not found.');
    const product = await this.prisma.product.findFirst({
      where: { id: productId, academyId, status: 'ACTIVE' },
      include: { category: true },
    });
    if (!product) throw new NotFoundException('Product not found.');

    const { wallet } = await this.ensureWalletForStudent(academyId, student.id, product.currency);
    const lots = await this.prisma.walletFundingLot.findMany({
      where: { walletId: wallet.id, status: 'ACTIVE' },
    });

    const evalRes = this.policyService.planItemConsumption(lots, {
      productId: product.id,
      courseId: product.courseId,
      productType: product.productType,
      categoryCode: product.category?.code,
      currency: product.currency,
      totalPriceMinor: product.priceMinor - product.discountMinor,
    });

    return serializeBigInt({
      productId: product.id,
      productPriceMinor: product.priceMinor - product.discountMinor,
      currency: product.currency,
      totalWalletAvailableMinor: wallet.availableBalanceMinor,
      eligibleBalanceMinor: evalRes.eligibleBalanceMinor,
      canAfford: evalRes.canAfford,
      shortfallMinor: evalRes.shortfallMinor,
      restrictionReasons: evalRes.reasons,
      lotPlan: evalRes.lotPlan,
    });
  }

  async listWallets(academyId: string, search?: string, status?: string) {
    const where: any = { academyId };
    if (status) where.status = status;
    if (search) {
      where.student = {
        OR: [
          { admissionNumber: { contains: search, mode: 'insensitive' } },
          {
            user: {
              OR: [
                { firstName: { contains: search, mode: 'insensitive' } },
                { lastName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
              ],
            },
          },
        ],
      };
    }

    const wallets = await this.prisma.wallet.findMany({
      where,
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        _count: { select: { fundingLots: true, orders: true } },
      },
      orderBy: { availableBalanceMinor: 'desc' },
      take: 200,
    });
    return serializeBigInt(wallets);
  }

  async setWalletStatus(academyId: string, walletId: string, status: 'ACTIVE' | 'FROZEN' | 'SUSPENDED', reason: string, actorId: string) {
    const wallet = await this.prisma.wallet.findFirst({ where: { id: walletId, academyId } });
    if (!wallet) throw new NotFoundException('Wallet not found.');
    if (wallet.status === 'CLOSED') {
      throw new BadRequestException('Closed wallets cannot be modified.');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const w = await tx.wallet.update({
        where: { id: walletId },
        data: { status, freezeReason: status === 'ACTIVE' ? null : reason, version: { increment: 1 } },
      });
      await tx.auditLog.create({
        data: {
          academyId,
          actorId,
          action: status === 'ACTIVE' ? 'WALLET_UNFROZEN' : `WALLET_${status}`,
          entityType: 'wallet',
          entityId: walletId,
          changes: { previous: wallet.status, next: status, reason },
        },
      });
      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: status === 'ACTIVE' ? 'WALLET_UNFROZEN' : 'WALLET_FROZEN',
          entityType: 'wallet',
          entityId: walletId,
          payload: { walletId, studentId: wallet.studentId, status, reason },
        },
      });
      return w;
    });
    return serializeBigInt(updated);
  }

  async getWalletDashboardStats(academyId: string) {
    const [
      wallets,
      programs,
      pendingApprovals,
      recentJournals,
      lastReconcil,
    ] = await Promise.all([
      this.prisma.wallet.findMany({ where: { academyId } }),
      this.prisma.sponsorshipProgram.findMany({ where: { academyId } }),
      this.prisma.financialApproval.count({ where: { academyId, status: 'PENDING' } }),
      this.prisma.ledgerTransaction.findMany({ where: { academyId }, orderBy: { postedAt: 'desc' }, take: 15 }),
      this.prisma.reconciliationRecord.findFirst({ where: { academyId }, orderBy: { executedAt: 'desc' } }),
    ]);

    const totalAvail = wallets.reduce((a, w) => a + w.availableBalanceMinor, 0n);
    const totalRes = wallets.reduce((a, w) => a + w.reservedBalanceMinor, 0n);
    const totalVerified = programs.reduce((a, p) => a + p.receivedAmountMinor, 0n);
    const totalAllocated = programs.reduce((a, p) => a + p.allocatedAmountMinor, 0n);
    const totalUtilized = programs.reduce((a, p) => a + p.utilizedAmountMinor, 0n);
    const totalRefunded = programs.reduce((a, p) => a + p.refundedAmountMinor, 0n);
    const totalExpired = programs.reduce((a, p) => a + p.expiredAmountMinor, 0n);

    return serializeBigInt({
      currency: 'INR',
      totalWallets: wallets.length,
      activeWallets: wallets.filter((w) => w.status === 'ACTIVE').length,
      frozenWallets: wallets.filter((w) => w.status === 'FROZEN').length,
      totalAvailableMinor: totalAvail,
      totalReservedMinor: totalRes,
      totalVerifiedFundingMinor: totalVerified,
      totalUnallocatedFundingMinor: totalVerified - totalAllocated,
      totalAllocatedMinor: totalAllocated,
      totalUtilizedMinor: totalUtilized,
      totalRefundedMinor: totalRefunded,
      totalExpiredMinor: totalExpired,
      pendingApprovals,
      reconciliationStatus: lastReconcil?.status || 'NOT_RUN_YET',
      lastReconciliationAt: lastReconcil?.executedAt || null,
      recentTransactions: recentJournals,
    });
  }

  /** Authorize parent accessing a child's wallet */
  async getChildWalletForParent(academyId: string, parentUserId: string, studentId: string) {
    const link = await this.prisma.parentStudentLink.findFirst({
      where: {
        academyId,
        studentId,
        status: 'active',
        isVerified: true,
        deletedAt: null,
        parent: { userId: parentUserId, deletedAt: null },
      },
    });
    if (!link) throw new ForbiddenException('Not authorized to view this student wallet.');
    const { wallet } = await this.ensureWalletForStudent(academyId, studentId, 'INR');
    const detail = await this.getWalletDetail(academyId, wallet.id);
    const transactions = await this.getWalletTransactions(academyId, wallet.id, 50);
    return { wallet: detail, transactions };
  }

  async exportStatementCsv(academyId: string, walletId: string): Promise<string> {
    const txs: any[] = await this.getWalletTransactions(academyId, walletId, 200);
    return buildSafeCsv(
      ['Date', 'Journal #', 'Type', 'Direction', 'Amount (Paise)', 'Currency', 'Description', 'Simulated'],
      txs.map((t) => [
        new Date(t.postedAt).toISOString(),
        t.journalNumber,
        t.transactionType,
        t.direction,
        t.amountMinor,
        t.currency,
        t.description,
        t.isSimulated ? 'YES' : 'NO',
      ]),
    );
  }

  async listFinancialApprovals(academyId: string) {
    return serializeBigInt(
      await this.prisma.financialApproval.findMany({
        where: { academyId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  }

  async requestAdjustment(
    academyId: string,
    walletId: string,
    dto: { amountMinor: number; notes: string },
    actorId: string,
  ) {
    const wallet = await this.prisma.wallet.findFirst({ where: { id: walletId, academyId } });
    if (!wallet) throw new NotFoundException('Wallet not found.');
    if (!dto.notes?.trim()) throw new BadRequestException('Adjustment justification note is required.');
    const amt = BigInt(Math.round(Number(dto.amountMinor || 0)));
    if (amt <= 0n) throw new BadRequestException('Adjustment amount must be greater than zero.');
    return serializeBigInt(
      await this.prisma.financialApproval.create({
        data: {
          academyId,
          entityType: 'wallet',
          entityId: walletId,
          actionType: 'ADJUSTMENT_REQUEST',
          amountMinor: amt,
          currency: wallet.currency,
          requestedById: actorId,
          status: 'PENDING',
          notes: dto.notes.trim(),
        },
      }),
    );
  }

  async rejectApproval(academyId: string, approvalId: string, notes: string, actorId: string) {
    const approval = await this.prisma.financialApproval.findFirst({ where: { id: approvalId, academyId } });
    if (!approval) throw new NotFoundException('Approval record not found.');
    if (approval.status !== 'PENDING') throw new BadRequestException('Approval is no longer pending.');
    if (approval.requestedById === actorId) {
      throw new ForbiddenException('Maker-checker violation: requester cannot review their own request.');
    }
    return serializeBigInt(
      await this.prisma.financialApproval.update({
        where: { id: approvalId },
        data: { status: 'REJECTED', reviewedById: actorId, reviewedAt: new Date(), notes: notes || approval.notes },
      }),
    );
  }
}
