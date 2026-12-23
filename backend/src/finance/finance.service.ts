import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../common/constants/safe-select';
import { CreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { CreateFeeAllocationDto } from './dto/create-fee-allocation.dto';
import { InitializeTransactionDto } from './dto/initialize-transaction.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { RazorpayWebhookDto } from './dto/razorpay-webhook.dto';
import * as crypto from 'crypto';
import { Prisma } from '@prisma/client';

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // FEE STRUCTURE OPERATIONS
  // ==========================================

  async createStructure(academyId: string, dto: CreateFeeStructureDto) {
    return this.prisma.feeStructure.create({
      data: {
        academyId,
        name: dto.name,
        description: dto.description,
        amount: dto.amount,
        frequency: dto.frequency,
      },
    });
  }

  async findAllStructures(academyId: string) {
    return this.prisma.feeStructure.findMany({
      where: { academyId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async removeStructure(academyId: string, id: string) {
    const struct = await this.prisma.feeStructure.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!struct) {
      throw new NotFoundException(`Fee structure with ID "${id}" not found.`);
    }

    return this.prisma.feeStructure.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ==========================================
  // FEE ALLOCATION OPERATIONS
  // ==========================================

  async createAllocation(academyId: string, dto: CreateFeeAllocationDto) {
    const struct = await this.prisma.feeStructure.findFirst({
      where: { id: dto.feeStructureId, academyId, deletedAt: null },
    });

    if (!struct) {
      throw new BadRequestException('Invalid fee structure reference.');
    }

    const student = await this.prisma.student.findFirst({
      where: { id: dto.studentId, academyId, deletedAt: null },
    });

    if (!student) {
      throw new BadRequestException('Student profile not found.');
    }

    const discount = dto.discountAmount || 0;
    const totalAmount = new Prisma.Decimal(struct.amount.toString());
    const discountDecimal = new Prisma.Decimal(discount.toString());
    const finalAmount = totalAmount.minus(discountDecimal);

    if (finalAmount.lessThan(0)) {
      throw new BadRequestException(
        'Discount amount cannot exceed fee amount.',
      );
    }

    // Store gross fee amount in totalAmount to satisfy CHECK (paid_amount + discount_amount <= total_amount)
    return this.prisma.feeAllocation.create({
      data: {
        academyId,
        feeStructureId: dto.feeStructureId,
        studentId: dto.studentId,
        dueDate: new Date(dto.dueDate),
        status: 'unpaid',
        totalAmount,
        paidAmount: new Prisma.Decimal(0),
        discountAmount: discountDecimal,
      },
    });
  }

  async findAllAllocations(
    academyId: string,
    studentId?: string,
    user?: { id: string; role: string },
  ) {
    const whereClause: any = { academyId, deletedAt: null };
    if (user?.role === 'STUDENT') {
      const ownStudent = await this.prisma.student.findFirst({
        where: { academyId, userId: user.id, deletedAt: null },
        select: { id: true },
      });
      if (!ownStudent) return [];
      whereClause.studentId = ownStudent.id;
    } else if (studentId) {
      whereClause.studentId = studentId;
    }

    return this.prisma.feeAllocation.findMany({
      where: whereClause,
      include: {
        feeStructure: true,
        student: { include: { user: { select: SAFE_USER_SELECT } } },
      },
      orderBy: { dueDate: 'asc' },
    });
  }

  async findOneAllocation(
    academyId: string,
    id: string,
    user?: { id: string; role: string },
  ) {
    const allocation = await this.prisma.feeAllocation.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        feeStructure: true,
        student: { include: { user: { select: SAFE_USER_SELECT } } },
        payments: { where: { deletedAt: null } },
        transactions: { where: { deletedAt: null } },
      },
    });

    if (!allocation) {
      throw new NotFoundException(
        `Allocation profile with ID "${id}" not found.`,
      );
    }

    if (user?.role === 'STUDENT' && allocation.student?.userId !== user.id) {
      throw new ForbiddenException(
        'You are not authorized to view another student\'s fee allocation.',
      );
    }

    return allocation;
  }

  // ==========================================
  // PAYMENTS & RAZORPAY INTEGRATIONS
  // ==========================================

  async initializeTransaction(
    academyId: string,
    dto: InitializeTransactionDto,
    user?: { id: string; role: string },
  ) {
    const allocation = await this.prisma.feeAllocation.findFirst({
      where: { id: dto.feeAllocationId, academyId, deletedAt: null },
      include: { student: { select: { id: true, userId: true } } },
    });

    if (!allocation) {
      throw new NotFoundException('Fee allocation profile not found.');
    }

    if (user?.role === 'STUDENT' && allocation.student?.userId !== user.id) {
      throw new ForbiddenException(
        'You are not authorized to initialize payment for another student.',
      );
    }

    if (user?.role === 'PARENT') {
      const link = await this.prisma.parentStudentLink.findFirst({
        where: {
          academyId,
          studentId: allocation.studentId,
          status: 'active',
          deletedAt: null,
          parent: { userId: user.id, deletedAt: null },
        },
      });
      if (!link) {
        throw new ForbiddenException(
          'You are not authorized to initialize payment for an unlinked student.',
        );
      }
    }

    const amountDecimal = new Prisma.Decimal(dto.amount.toString());
    const remainingBalance = allocation.totalAmount.minus(
      allocation.paidAmount,
    );

    if (amountDecimal.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Transaction amount must be positive.');
    }

    if (amountDecimal.greaterThan(remainingBalance)) {
      throw new BadRequestException(
        'Transaction amount exceeds remaining unpaid balance.',
      );
    }

    const orderId = `order_${crypto.randomBytes(12).toString('hex')}`;

    // Create record mapping transaction attempt details
    const tx = await this.prisma.paymentTransaction.create({
      data: {
        academyId,
        feeAllocationId: dto.feeAllocationId,
        amount: amountDecimal,
        paymentMethod: dto.paymentMethod,
        gatewayProvider: dto.gatewayProvider,
        gatewayOrderId: orderId,
        status: 'pending',
      },
    });

    return {
      transactionId: tx.id,
      gatewayOrderId: orderId,
      amount: dto.amount,
      currency: allocation.currency || process.env.DEFAULT_CURRENCY || 'USD',
      isSimulated: process.env.APP_MODE === 'demo',
    };
  }

  async verifyWebhook(
    academyId: string,
    signature: string | undefined,
    rawBody: any,
    dto: RazorpayWebhookDto,
  ) {
    if (!signature || typeof signature !== 'string') {
      throw new BadRequestException('Missing payment webhook signature.');
    }

    // Fail closed: require configured webhook secret (env or academy settings)
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || secret.trim().length < 16) {
      throw new ForbiddenException(
        'Payment webhook verification is not configured for this environment.',
      );
    }

    const computedSignature = crypto
      .createHmac('sha256', secret)
      .update(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody))
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(computedSignature, 'utf8');
    const isValid =
      sigBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(sigBuf, expectedBuf);

    if (!isValid) {
      throw new BadRequestException('Webhook signature verification failed.');
    }

    // Process only payment success capture events
    if (dto.event !== 'payment.captured') {
      return { status: 'ignored' };
    }

    const paymentDetails = dto.payload.payment.entity;
    const orderId = paymentDetails.order_id;
    const transactionRef = paymentDetails.id;

    const txRecord = await this.prisma.paymentTransaction.findFirst({
      where: {
        academyId,
        gatewayOrderId: orderId,
        status: 'pending',
        deletedAt: null,
      },
    });

    if (!txRecord) {
      throw new NotFoundException('Payment transaction order not registered.');
    }

    return this.prisma.$transaction(async (tx: any) => {
      // 1. Mark transaction completed
      await tx.paymentTransaction.update({
        where: { id: txRecord.id },
        data: {
          status: 'completed',
          gatewayTransactionRef: transactionRef,
          gatewayResponse: paymentDetails,
        },
      });

      // 2. Register unique receipt ledgers
      const receiptNo = `REC-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const payment = await tx.payment.create({
        data: {
          academyId,
          feeAllocationId: txRecord.feeAllocationId,
          paymentTransactionId: txRecord.id,
          amountPaid: txRecord.amount,
          receiptNumber: receiptNo,
          paymentMode: 'online_gateway',
          referenceNo: transactionRef,
          remarks: 'Realized via Razorpay Payment Gateway.',
        },
      });

      // 3. Update allocation status
      const allocation = await tx.feeAllocation.findUnique({
        where: { id: txRecord.feeAllocationId },
      });

      const totalPaid = allocation.paidAmount.add(txRecord.amount);
      const isCompleted = totalPaid.greaterThanOrEqualTo(
        allocation.totalAmount,
      );

      await tx.feeAllocation.update({
        where: { id: txRecord.feeAllocationId },
        data: {
          paidAmount: totalPaid,
          status: isCompleted ? 'paid' : 'partially_paid',
        },
      });

      return payment;
    });
  }

  async recordOfflinePayment(
    academyId: string,
    recordedBy: string,
    dto: RecordPaymentDto,
  ) {
    const amountDecimal = new Prisma.Decimal(dto.amountPaid.toString());
    if (amountDecimal.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Payment amount must be greater than zero.');
    }

    // Lock allocation row inside transaction to prevent concurrent lost updates / overpayment
    return this.prisma.$transaction(async (tx: any) => {
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          total_amount: Prisma.Decimal;
          paid_amount: Prisma.Decimal;
          discount_amount: Prisma.Decimal;
          status: string;
        }>
      >`
        SELECT id, total_amount, paid_amount, discount_amount, status
        FROM fee_allocations
        WHERE id = ${dto.feeAllocationId}::uuid
          AND academy_id = ${academyId}::uuid
          AND deleted_at IS NULL
        FOR UPDATE
      `;

      const locked = lockedRows?.[0];
      if (!locked) {
        throw new NotFoundException('Fee allocation profile not found.');
      }

      if (locked.status === 'void' || locked.status === 'paid') {
        throw new BadRequestException(
          `Cannot record payment for an allocation with status "${locked.status}".`,
        );
      }

      const currentTotal = new Prisma.Decimal(locked.total_amount.toString());
      const currentPaid = new Prisma.Decimal(locked.paid_amount.toString());
      const currentDiscount = new Prisma.Decimal(
        (locked.discount_amount || 0).toString(),
      );
      const netPayable = currentTotal.minus(currentDiscount);
      const remainingBalance = netPayable.minus(currentPaid);

      if (amountDecimal.greaterThan(remainingBalance)) {
        throw new BadRequestException('Paid amount exceeds remaining balance.');
      }

      const receiptNo = `REC-OFF-${Date.now()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

      // 1. Create realized payment ledger
      const payment = await tx.payment.create({
        data: {
          academyId,
          feeAllocationId: dto.feeAllocationId,
          amountPaid: amountDecimal,
          receiptNumber: receiptNo,
          paymentMode: dto.paymentMode,
          referenceNo: dto.referenceNo,
          remarks: dto.remarks,
          recordedBy,
        },
      });

      // 2. Update allocation status against net payable (total - discount)
      const totalPaid = currentPaid.add(amountDecimal);
      const isCompleted = totalPaid.greaterThanOrEqualTo(netPayable);

      await tx.feeAllocation.update({
        where: { id: dto.feeAllocationId },
        data: {
          paidAmount: totalPaid,
          status: isCompleted ? 'paid' : 'partially_paid',
        },
      });

      return payment;
    });
  }

  async getPaymentHistory(
    academyId: string,
    studentId: string,
    user?: { id: string; role: string },
  ) {
    if (user?.role === 'STUDENT') {
      const ownStudent = await this.prisma.student.findFirst({
        where: { academyId, userId: user.id, deletedAt: null },
        select: { id: true },
      });
      if (!ownStudent || ownStudent.id !== studentId) {
        throw new ForbiddenException(
          'You are not authorized to view another student\'s payment history.',
        );
      }
    }

    return this.prisma.payment.findMany({
      where: {
        academyId,
        feeAllocation: {
          studentId,
          deletedAt: null,
        },
        deletedAt: null,
      },
      include: {
        feeAllocation: {
          include: { feeStructure: true },
        },
      },
      orderBy: { paymentDate: 'desc' },
    });
  }

  async getReceipt(
    academyId: string,
    id: string,
    user?: { id: string; role: string },
  ) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        feeAllocation: {
          include: {
            feeStructure: true,
            student: { include: { user: { select: SAFE_USER_SELECT } } },
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Receipt ledger record not found.');
    }

    if (
      user?.role === 'STUDENT' &&
      payment.feeAllocation?.student?.userId !== user.id
    ) {
      throw new ForbiddenException(
        'You are not authorized to view another student\'s receipt.',
      );
    }

    return {
      receiptNumber: payment.receiptNumber,
      paymentDate: payment.paymentDate,
      amountPaid: payment.amountPaid,
      paymentMode: payment.paymentMode,
      referenceNo: payment.referenceNo,
      remarks: payment.remarks,
      feeDetails: {
        structureName: payment.feeAllocation.feeStructure.name,
        totalAllocated: payment.feeAllocation.totalAmount,
        discountApplied: payment.feeAllocation.discountAmount,
      },
      studentDetails: {
        firstName: payment.feeAllocation.student.user.firstName,
        lastName: payment.feeAllocation.student.user.lastName,
        admissionNumber: payment.feeAllocation.student.admissionNumber,
      },
    };
  }
}
