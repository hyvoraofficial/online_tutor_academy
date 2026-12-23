import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { WalletService } from '../wallet/wallet.service';
import { WalletPolicyService } from '../wallet/wallet-policy.service';
import { serializeBigInt } from '../common/utils/money.util';

@Injectable()
export class MarketplaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly walletService: WalletService,
    private readonly policyService: WalletPolicyService,
  ) {}

  async listCategories(academyId: string) {
    return this.prisma.productCategory.findMany({ where: { academyId, isActive: true }, orderBy: { name: 'asc' } });
  }

  async createCategory(academyId: string, dto: { name: string; code: string; description?: string }) {
    return this.prisma.productCategory.create({
      data: {
        academyId,
        name: dto.name,
        code: dto.code.toUpperCase().trim(),
        description: dto.description || null,
      },
    });
  }

  async listProducts(academyId: string, filters: { categoryCode?: string; productType?: string; search?: string }) {
    const where: any = { academyId, status: 'ACTIVE' };
    if (filters.productType) where.productType = filters.productType;
    if (filters.categoryCode) where.category = { code: filters.categoryCode.toUpperCase() };
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { sku: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    const items = await this.prisma.product.findMany({
      where,
      include: { category: true, course: { select: { id: true, name: true, code: true, deliveryMode: true, duration: true, skillTags: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return serializeBigInt(
      items.map((p) => ({
        ...p,
        finalPriceMinor: p.priceMinor - p.discountMinor,
        availableStock: p.trackInventory ? p.stockQuantity - p.reservedQuantity : null,
      })),
    );
  }

  async createProduct(academyId: string, dto: any, actorId: string) {
    const priceMinor = BigInt(Math.round(Number(dto.priceMinor)));
    const discountMinor = BigInt(Math.max(0, Math.round(Number(dto.discountMinor || 0))));
    if (priceMinor < 0n || discountMinor > priceMinor) {
      throw new BadRequestException('Invalid product pricing.');
    }
    const trackInventory = dto.productType === 'PHYSICAL_PRODUCT' ? true : Boolean(dto.trackInventory);
    const initialStock = Math.max(0, Math.round(Number(dto.stockQuantity || 0)));

    const product = await this.prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          academyId,
          categoryId: dto.categoryId || null,
          courseId: dto.courseId || null,
          sku: String(dto.sku || `SKU-${crypto.randomBytes(3).toString('hex')}`).toUpperCase(),
          name: dto.name,
          description: dto.description || null,
          productType: dto.productType || 'COURSE',
          priceMinor,
          discountMinor,
          currency: String(dto.currency || 'INR').toUpperCase(),
          stockQuantity: initialStock,
          trackInventory,
          imageUrl: dto.imageUrl || null,
          status: 'ACTIVE',
        },
        include: { category: true },
      });
      if (trackInventory && initialStock > 0) {
        await tx.inventoryTransaction.create({
          data: {
            productId: p.id,
            txType: 'RECEIPT',
            quantityDelta: initialStock,
            stockAfter: initialStock,
            actorId,
            notes: 'Initial stock receipt',
          },
        });
      }
      return p;
    });
    return serializeBigInt(product);
  }

  async adjustStock(academyId: string, productId: string, quantityDelta: number, notes: string, actorId: string) {
    const delta = Math.trunc(Number(quantityDelta));
    if (!Number.isInteger(delta) || delta === 0) throw new BadRequestException('quantityDelta must be non-zero integer.');
    return this.prisma.$transaction(async (tx) => {
      const rows: any[] = await tx.$queryRawUnsafe(
        `SELECT id, stock_quantity, reserved_quantity FROM products WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
        productId,
        academyId,
      );
      if (!rows.length) throw new NotFoundException('Product not found.');
      const next = Number(rows[0].stock_quantity) + delta;
      if (next < Number(rows[0].reserved_quantity)) {
        throw new BadRequestException('Stock adjustment cannot fall below reserved quantity.');
      }
      const updated = await tx.product.update({
        where: { id: productId },
        data: { stockQuantity: next },
      });
      await tx.inventoryTransaction.create({
        data: {
          productId,
          txType: delta > 0 ? 'RECEIPT' : 'ADJUSTMENT',
          quantityDelta: delta,
          stockAfter: next,
          actorId,
          notes: notes || 'Stock adjustment',
        },
      });
      return serializeBigInt(updated);
    });
  }

  /**
   * PRODUCTION-GRADE CLOSED-LOOP WALLET CHECKOUT ENGINE (Sections 19, 20, 21, 22, 23).
   * - Derives studentId strictly from authenticated session (NEVER trusts client price/balance/eligibility)
   * - Requires Idempotency-Key header with request payload fingerprint verification
   * - Acquires row-level FOR UPDATE locks on Wallet -> Funding Lots -> Products (deadlock-safe order)
   * - Supports multi-lot earliest-expiry-first consumption
   * - Creates WalletHold reservations for physical products OR instant settlement + CourseEnrollment for courses
   * - Rolls back completely on ANY failure
   */
  async checkout(
    academyId: string,
    userId: string,
    dto: { items: Array<{ productId: string; quantity: number }>; paymentMethod?: string; paymentReference?: string; paymentChannel?: string; notes?: string },
    idempotencyKey: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException('Idempotency-Key header is required for checkout.');
    }
    if (!Array.isArray(dto.items) || dto.items.length === 0) {
      throw new BadRequestException('Checkout items must be non-empty.');
    }
    const method = (dto.paymentMethod || 'WALLET').toUpperCase();
    if (method === 'ONLINE') {
      throw new BadRequestException(
        'Online payment gateway (Razorpay) requires external configuration. Please use ScholarB Wallet or Direct Payment (UPI / Bank Transfer).',
      );
    }
    if (method !== 'WALLET' && method !== 'DIRECT_PAYMENT') {
      throw new BadRequestException('Supported payment methods are WALLET and DIRECT_PAYMENT.');
    }

    if (method === 'DIRECT_PAYMENT') {
      return this.checkoutDirectPayment(academyId, userId, dto, idempotencyKey.trim());
    }

    const fingerprint = crypto
      .createHash('sha256')
      .update(JSON.stringify({ userId, items: [...dto.items].sort((a, b) => a.productId.localeCompare(b.productId)) }))
      .digest('hex');

    const student = await this.prisma.student.findFirst({
      where: { academyId, userId, deletedAt: null },
    });
    if (!student) throw new ForbiddenException('Only authenticated students can purchase from the marketplace.');

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Idempotency check
      const existingIdemp = await tx.idempotencyRecord.findUnique({
        where: { uq_idempotency_academy_key: { academyId, idempotencyKey: idempotencyKey.trim() } },
      });
      if (existingIdemp) {
        if (existingIdemp.requestFingerprint !== fingerprint) {
          throw new ConflictException('Idempotency-Key was already used with a different checkout payload.');
        }
        if (existingIdemp.status === 'COMPLETED' && existingIdemp.responseJson) {
          return { ...(existingIdemp.responseJson as any), idempotentReplay: true };
        }
        throw new ConflictException('Duplicate checkout request is already processing.');
      }

      await tx.idempotencyRecord.create({
        data: {
          academyId,
          idempotencyKey: idempotencyKey.trim(),
          operationType: 'MARKETPLACE_CHECKOUT',
          actorId: userId,
          requestFingerprint: fingerprint,
          status: 'PROCESSING',
        },
      });

      // 2. Ensure wallet exists and acquire row lock (FOR UPDATE)
      const { wallet: baseWallet } = await this.walletService.ensureWalletForStudentTx(tx, academyId, student.id, 'INR', userId);
      const lockedWallets: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM wallets WHERE id = $1::uuid FOR UPDATE`,
        baseWallet.id,
      );
      const wallet = lockedWallets[0];
      if (wallet.status !== 'ACTIVE') {
        throw new ForbiddenException(`Wallet status is ${wallet.status}. Purchases are blocked.`);
      }

      // 3. Lock & fetch active funding lots
      const lockedLots: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM wallet_funding_lots WHERE wallet_id = $1::uuid AND status = 'ACTIVE' ORDER BY expires_at ASC NULLS LAST, allocated_at ASC, id ASC FOR UPDATE`,
        wallet.id,
      );
      const lotBalances = new Map<string, bigint>();
      const normalizedLots = lockedLots.map((l) => {
        const rem = BigInt(l.remaining_amount_minor);
        lotBalances.set(l.id, rem);
        return {
          id: l.id,
          programId: l.program_id,
          status: l.status,
          remainingAmountMinor: rem,
          expiresAt: l.expires_at ? new Date(l.expires_at) : null,
          allocatedAt: new Date(l.allocated_at),
          currency: l.currency,
          policySnapshotJson: l.policy_snapshot_json || {},
        };
      });

      // 4. Lock & validate authoritative products in sorted ID order
      const sortedItems = [...dto.items].sort((a, b) => a.productId.localeCompare(b.productId));
      let subtotalMinor = 0n;
      let discountMinor = 0n;
      let hasPhysical = false;

      const resolvedItems: Array<{
        product: any;
        categoryCode: string | null;
        quantity: number;
        unitPriceMinor: bigint;
        totalPriceMinor: bigint;
        lotPlan: Array<{ fundingLotId: string; programId: string; amountMinor: bigint }>;
      }> = [];

      for (const reqItem of sortedItems) {
        const qty = Math.trunc(Number(reqItem.quantity));
        if (!Number.isInteger(qty) || qty <= 0 || qty > 50) {
          throw new BadRequestException('Item quantity must be an integer between 1 and 50.');
        }

        const pRows: any[] = await tx.$queryRawUnsafe(
          `SELECT * FROM products WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
          reqItem.productId,
          academyId,
        );
        if (!pRows.length || pRows[0].status !== 'ACTIVE') {
          throw new NotFoundException(`Product ${reqItem.productId} is unavailable.`);
        }
        const prod = pRows[0];
        if (prod.currency !== wallet.currency) {
          throw new BadRequestException(`Currency mismatch for product ${prod.name}.`);
        }

        // Stock check for physical goods
        if (prod.track_inventory) {
          hasPhysical = true;
          const availStock = Number(prod.stock_quantity) - Number(prod.reserved_quantity);
          if (availStock < qty) {
            throw new ConflictException(`Insufficient stock for "${prod.name}" (available: ${availStock}).`);
          }
        }

        // Duplicate course enrollment guard
        if (prod.product_type === 'COURSE' && prod.course_id) {
          const existingEnroll = await tx.courseEnrollment.findUnique({
            where: { uq_course_enrollment_student_course: { studentId: student.id, courseId: prod.course_id } },
          });
          if (existingEnroll && existingEnroll.status === 'ACTIVE') {
            throw new ConflictException(`Student is already enrolled in course "${prod.name}".`);
          }
        }

        let categoryCode: string | null = null;
        if (prod.category_id) {
          const cat = await tx.productCategory.findUnique({ where: { id: prod.category_id } });
          categoryCode = cat?.code || null;
        }

        const rawUnit = BigInt(prod.price_minor);
        const unitDisc = BigInt(prod.discount_minor);
        const netUnit = rawUnit - unitDisc;
        const lineTotal = netUnit * BigInt(qty);
        subtotalMinor += rawUnit * BigInt(qty);
        discountMinor += unitDisc * BigInt(qty);

        // 5. Evaluate spending policies & plan multi-lot consumption
        const evalRes = this.policyService.planItemConsumption(
          normalizedLots,
          {
            productId: prod.id,
            courseId: prod.course_id,
            productType: prod.product_type,
            categoryCode,
            currency: prod.currency,
            totalPriceMinor: lineTotal,
          },
          lotBalances,
        );

        if (!evalRes.canAfford) {
          const fmt = (minor: bigint) => {
            const val = Number(minor) / 100;
            const prefix = wallet.currency === 'INR' ? '₹' : `${wallet.currency} `;
            return `${prefix}${val.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
          };
          const details = evalRes.reasons.length > 0 ? ` ${evalRes.reasons.join('; ')}.` : '';
          throw new BadRequestException(
            `Insufficient eligible wallet credits for "${prod.name}". Price: ${fmt(lineTotal)} | Eligible: ${fmt(evalRes.eligibleBalanceMinor)} | Total Wallet: ${fmt(BigInt(wallet.available_balance_minor))}.${details} Switch to "Pay with Own Money (Self-Pay)" to buy this item.`,
          );
        }

        resolvedItems.push({
          product: prod,
          categoryCode,
          quantity: qty,
          unitPriceMinor: netUnit,
          totalPriceMinor: lineTotal,
          lotPlan: evalRes.lotPlan,
        });
      }

      const totalMinor = subtotalMinor - discountMinor;
      if (BigInt(wallet.available_balance_minor) < totalMinor) {
        throw new BadRequestException('Insufficient available wallet balance.');
      }

      // 6. Create Order + Items + Funding Consumption Breakdown
      const orderNumber = `ORD-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const orderStatus = hasPhysical ? 'RESERVED' : 'COMPLETED';

      const order = await tx.marketplaceOrder.create({
        data: {
          academyId,
          orderNumber,
          studentId: student.id,
          walletId: wallet.id,
          currency: wallet.currency,
          subtotalMinor,
          discountMinor,
          totalMinor,
          paymentMethod: 'WALLET',
          status: orderStatus,
          fulfillmentStatus: hasPhysical ? 'PROCESSING' : 'COMPLETED',
          idempotencyKey: idempotencyKey.trim(),
          isSimulated: process.env.APP_MODE !== 'production',
        },
      });

      const flatLotBreakdown: Array<{ fundingLotId: string; programId: string; amountMinor: string }> = [];

      for (const ri of resolvedItems) {
        const orderItem = await tx.marketplaceOrderItem.create({
          data: {
            orderId: order.id,
            productId: ri.product.id,
            courseId: ri.product.course_id || null,
            productName: ri.product.name,
            productType: ri.product.product_type,
            quantity: ri.quantity,
            unitPriceMinor: ri.unitPriceMinor,
            totalPriceMinor: ri.totalPriceMinor,
          },
        });

        for (const lp of ri.lotPlan) {
          await tx.fundingConsumptionRecord.create({
            data: {
              orderItemId: orderItem.id,
              fundingLotId: lp.fundingLotId,
              amountMinor: lp.amountMinor,
              currency: wallet.currency,
            },
          });
          flatLotBreakdown.push({
            fundingLotId: lp.fundingLotId,
            programId: lp.programId,
            amountMinor: lp.amountMinor.toString(),
          });

          if (hasPhysical) {
            await tx.walletFundingLot.update({
              where: { id: lp.fundingLotId },
              data: {
                remainingAmountMinor: { decrement: lp.amountMinor },
                reservedAmountMinor: { increment: lp.amountMinor },
              },
            });
          } else {
            const updatedLot = await tx.walletFundingLot.update({
              where: { id: lp.fundingLotId },
              data: {
                remainingAmountMinor: { decrement: lp.amountMinor },
                consumedAmountMinor: { increment: lp.amountMinor },
              },
            });
            if (updatedLot.remainingAmountMinor === 0n) {
              await tx.walletFundingLot.update({ where: { id: lp.fundingLotId }, data: { status: 'DEPLETED' } });
            }
            await tx.sponsorshipProgram.update({
              where: { id: lp.programId },
              data: { utilizedAmountMinor: { increment: lp.amountMinor } },
            });
          }
        }

        // Physical inventory reservation
        if (ri.product.track_inventory) {
          await tx.product.update({
            where: { id: ri.product.id },
            data: { reservedQuantity: { increment: ri.quantity } },
          });
          await tx.inventoryTransaction.create({
            data: {
              productId: ri.product.id,
              txType: 'RESERVATION',
              quantityDelta: -ri.quantity,
              stockAfter: Number(ri.product.stock_quantity),
              referenceType: 'marketplace_order',
              referenceId: order.id,
              actorId: userId,
              notes: `Reserved for order ${orderNumber}`,
            },
          });
        }

        // Automatic Course Enrollment for course/training purchases!
        if ((ri.product.product_type === 'COURSE' || ri.product.product_type === 'TRAINING_PROGRAM') && ri.product.course_id) {
          await tx.courseEnrollment.upsert({
            where: { uq_course_enrollment_student_course: { studentId: student.id, courseId: ri.product.course_id } },
            update: { status: 'ACTIVE', orderId: order.id },
            create: {
              academyId,
              studentId: student.id,
              courseId: ri.product.course_id,
              orderId: order.id,
              status: 'ACTIVE',
            },
          });
          await tx.transactionalOutboxEvent.create({
            data: {
              academyId,
              eventType: 'COURSE_ENROLLED',
              entityType: 'course_enrollment',
              entityId: ri.product.course_id,
              audienceUserIds: [userId],
              payload: { studentId: student.id, courseId: ri.product.course_id, orderId: order.id },
            },
          });
        }
      }

      // 7. Double-Entry Ledger Posting (DR Student Wallet / CR Reserved OR Settlement)
      const creditAccount = hasPhysical
        ? await this.ledgerService.ensureSystemAccount(tx, academyId, 'STUDENT_RESERVED', wallet.currency)
        : await this.ledgerService.ensureSystemAccount(tx, academyId, 'COURSE_SETTLEMENT', wallet.currency);

      const { journal } = await this.ledgerService.postJournal(tx, {
        academyId,
        transactionType: hasPhysical ? 'WALLET_RESERVATION' : 'MARKETPLACE_PURCHASE',
        businessRefType: 'marketplace_order',
        businessRefId: order.id,
        description: `${hasPhysical ? 'Reserved' : 'Purchased'} order ${orderNumber}`,
        currency: wallet.currency,
        idempotencyKey: `order-jrn-${order.id}`,
        actorId: userId,
        isSimulated: process.env.APP_MODE !== 'production',
        entries: [
          { accountId: wallet.ledger_account_id, entryType: 'DEBIT', amountMinor: totalMinor, memo: orderNumber },
          { accountId: creditAccount.id, entryType: 'CREDIT', amountMinor: totalMinor, memo: hasPhysical ? 'Reserved hold' : 'Course settlement' },
        ],
      });

      let holdId: string | null = null;
      if (hasPhysical) {
        const hold = await tx.walletHold.create({
          data: {
            walletId: wallet.id,
            orderId: order.id,
            amountMinor: totalMinor,
            currency: wallet.currency,
            lotBreakdownJson: flatLotBreakdown,
            status: 'ACTIVE',
            reason: `Physical order ${orderNumber}`,
            expiresAt: new Date(Date.now() + 72 * 3600 * 1000),
            idempotencyKey: `hold-${order.id}`,
          },
        });
        holdId = hold.id;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            availableBalanceMinor: { decrement: totalMinor },
            reservedBalanceMinor: { increment: totalMinor },
            version: { increment: 1 },
          },
        });
      } else {
        await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            availableBalanceMinor: { decrement: totalMinor },
            version: { increment: 1 },
          },
        });
      }

      const finalOrder = await tx.marketplaceOrder.update({
        where: { id: order.id },
        data: { ledgerTransactionId: journal.id, holdId },
        include: { items: { include: { consumptions: true } } },
      });

      await tx.notification.create({
        data: {
          academyId,
          userId,
          title: `Order ${orderNumber} ${hasPhysical ? 'Reserved' : 'Confirmed'}`,
          message: `₹${(Number(totalMinor) / 100).toLocaleString('en-IN')} ${hasPhysical ? 'reserved' : 'debited'} from your ScholarB Wallet.`,
          type: 'order',
        },
      });

      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: hasPhysical ? 'FUNDS_RESERVED' : 'ORDER_COMPLETED',
          entityType: 'marketplace_order',
          entityId: order.id,
          audienceUserIds: [userId],
          payload: { orderId: order.id, orderNumber, totalMinor: totalMinor.toString(), currency: wallet.currency },
        },
      });

      const responseObj = serializeBigInt({
        order: finalOrder,
        journalId: journal.id,
        fundingBreakdown: flatLotBreakdown,
        idempotentReplay: false,
      });

      await tx.idempotencyRecord.update({
        where: { uq_idempotency_academy_key: { academyId, idempotencyKey: idempotencyKey.trim() } },
        data: { status: 'COMPLETED', entityId: order.id, responseJson: responseObj as any },
      });

      return responseObj;
    });

    return result;
  }

  /** Capture a physical order hold & deduct stock during Admin fulfillment. */
  async fulfillOrder(academyId: string, orderId: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const orderRows: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM marketplace_orders WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
        orderId,
        academyId,
      );
      if (!orderRows.length) throw new NotFoundException('Order not found.');
      const order = orderRows[0];
      if (order.status === 'FULFILLED' || order.status === 'COMPLETED') {
        return serializeBigInt({ order, idempotentReplay: true });
      }
      if (order.status !== 'RESERVED' || !order.hold_id) {
        throw new BadRequestException(`Order status ${order.status} cannot be fulfilled via hold capture.`);
      }

      const hold = await tx.walletHold.findUniqueOrThrow({ where: { id: order.hold_id } });
      const amt = hold.amountMinor;
      const reservedAcct = await this.ledgerService.ensureSystemAccount(tx, academyId, 'STUDENT_RESERVED', order.currency);
      const productAcct = await this.ledgerService.ensureSystemAccount(tx, academyId, 'PRODUCT_SETTLEMENT', order.currency);

      await this.ledgerService.postJournal(tx, {
        academyId,
        transactionType: 'HOLD_CAPTURED',
        businessRefType: 'marketplace_order',
        businessRefId: order.id,
        description: `Fulfilled order ${order.order_number} (hold captured)`,
        currency: order.currency,
        idempotencyKey: `capture-${order.id}`,
        actorId,
        entries: [
          { accountId: reservedAcct.id, entryType: 'DEBIT', amountMinor: amt },
          { accountId: productAcct.id, entryType: 'CREDIT', amountMinor: amt },
        ],
      });

      await tx.wallet.update({
        where: { id: order.wallet_id },
        data: { reservedBalanceMinor: { decrement: amt }, version: { increment: 1 } },
      });

      const breakdown = Array.isArray(hold.lotBreakdownJson) ? (hold.lotBreakdownJson as any[]) : [];
      for (const b of breakdown) {
        const bAmt = BigInt(b.amountMinor);
        const lot = await tx.walletFundingLot.update({
          where: { id: b.fundingLotId },
          data: { reservedAmountMinor: { decrement: bAmt }, consumedAmountMinor: { increment: bAmt } },
        });
        if (lot.remainingAmountMinor === 0n && lot.reservedAmountMinor === 0n) {
          await tx.walletFundingLot.update({ where: { id: b.fundingLotId }, data: { status: 'DEPLETED' } });
        }
        await tx.sponsorshipProgram.update({
          where: { id: b.programId },
          data: { utilizedAmountMinor: { increment: bAmt } },
        });
      }

      const items = await tx.marketplaceOrderItem.findMany({ where: { orderId } });
      for (const it of items) {
        const p = await tx.product.findUnique({ where: { id: it.productId } });
        if (p?.trackInventory) {
          await tx.product.update({
            where: { id: p.id },
            data: { stockQuantity: { decrement: it.quantity }, reservedQuantity: { decrement: it.quantity } },
          });
          await tx.inventoryTransaction.create({
            data: {
              productId: p.id,
              txType: 'DEDUCTION',
              quantityDelta: -it.quantity,
              stockAfter: p.stockQuantity - it.quantity,
              referenceType: 'marketplace_order',
              referenceId: order.id,
              actorId,
              notes: `Fulfilled order ${order.order_number}`,
            },
          });
        }
      }

      await tx.walletHold.update({ where: { id: hold.id }, data: { status: 'CAPTURED' } });
      const updated = await tx.marketplaceOrder.update({
        where: { id: orderId },
        data: { status: 'FULFILLED', fulfillmentStatus: 'DELIVERED' },
      });
      return serializeBigInt({ order: updated, idempotentReplay: false });
    });
  }

  /**
   * Direct self-pay checkout (UPI / Bank Transfer / Cash — pending Admin verification).
   * Does NOT debit sponsor wallet credits and does NOT fabricate online payment gateway success.
   */
  private async checkoutDirectPayment(
    academyId: string,
    userId: string,
    dto: { items: Array<{ productId: string; quantity: number }>; paymentReference?: string; paymentChannel?: string; notes?: string },
    idempotencyKey: string,
  ) {
    const fingerprint = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          mode: 'DIRECT_PAYMENT',
          userId,
          items: [...dto.items].sort((a, b) => a.productId.localeCompare(b.productId)),
          ref: dto.paymentReference || '',
          channel: dto.paymentChannel || 'UPI',
        }),
      )
      .digest('hex');

    const student = await this.prisma.student.findFirst({
      where: { academyId, userId, deletedAt: null },
    });
    if (!student) throw new ForbiddenException('Only authenticated students can purchase from the marketplace.');

    return this.prisma.$transaction(async (tx) => {
      const existingIdemp = await tx.idempotencyRecord.findUnique({
        where: { uq_idempotency_academy_key: { academyId, idempotencyKey } },
      });
      if (existingIdemp) {
        if (existingIdemp.requestFingerprint !== fingerprint) {
          throw new ConflictException('Idempotency-Key was already used with a different checkout payload.');
        }
        if (existingIdemp.status === 'COMPLETED' && existingIdemp.responseJson) {
          return { ...(existingIdemp.responseJson as any), idempotentReplay: true };
        }
        throw new ConflictException('Duplicate checkout request is already processing.');
      }

      await tx.idempotencyRecord.create({
        data: {
          academyId,
          idempotencyKey,
          operationType: 'MARKETPLACE_DIRECT_CHECKOUT',
          actorId: userId,
          requestFingerprint: fingerprint,
          status: 'PROCESSING',
        },
      });

      const { wallet } = await this.walletService.ensureWalletForStudentTx(tx, academyId, student.id, 'INR', userId);
      const sortedItems = [...dto.items].sort((a, b) => a.productId.localeCompare(b.productId));

      let subtotalMinor = 0n;
      let discountMinor = 0n;
      const resolvedItems: Array<{ product: any; quantity: number; unitPriceMinor: bigint; totalPriceMinor: bigint }> = [];

      for (const reqItem of sortedItems) {
        const qty = Math.trunc(Number(reqItem.quantity));
        if (!Number.isInteger(qty) || qty <= 0 || qty > 50) {
          throw new BadRequestException('Item quantity must be an integer between 1 and 50.');
        }
        const pRows: any[] = await tx.$queryRawUnsafe(
          `SELECT * FROM products WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
          reqItem.productId,
          academyId,
        );
        if (!pRows.length || pRows[0].status !== 'ACTIVE') {
          throw new NotFoundException(`Product ${reqItem.productId} is unavailable.`);
        }
        const prod = pRows[0];
        if (prod.track_inventory) {
          const availStock = Number(prod.stock_quantity) - Number(prod.reserved_quantity);
          if (availStock < qty) {
            throw new ConflictException(`Insufficient stock for "${prod.name}" (available: ${availStock}).`);
          }
        }
        if (prod.product_type === 'COURSE' && prod.course_id) {
          const existingEnroll = await tx.courseEnrollment.findUnique({
            where: { uq_course_enrollment_student_course: { studentId: student.id, courseId: prod.course_id } },
          });
          if (existingEnroll && existingEnroll.status === 'ACTIVE') {
            throw new ConflictException(`Student is already enrolled in course "${prod.name}".`);
          }
        }
        const rawUnit = BigInt(prod.price_minor);
        const unitDisc = BigInt(prod.discount_minor);
        const netUnit = rawUnit - unitDisc;
        subtotalMinor += rawUnit * BigInt(qty);
        discountMinor += unitDisc * BigInt(qty);
        resolvedItems.push({ product: prod, quantity: qty, unitPriceMinor: netUnit, totalPriceMinor: netUnit * BigInt(qty) });
      }

      const totalMinor = subtotalMinor - discountMinor;
      const orderNumber = `ORD-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const channel = (dto.paymentChannel || 'UPI').toUpperCase();
      const refText = dto.paymentReference?.trim() ? ` | Ref: ${dto.paymentReference.trim()}` : '';
      const noteText = `Self-Pay via ${channel}${refText}${dto.notes?.trim() ? ` | ${dto.notes.trim()}` : ''}`;

      const order = await tx.marketplaceOrder.create({
        data: {
          academyId,
          orderNumber,
          studentId: student.id,
          walletId: wallet.id,
          currency: 'INR',
          subtotalMinor,
          discountMinor,
          totalMinor,
          paymentMethod: 'DIRECT_PAYMENT',
          status: 'PENDING_PAYMENT',
          fulfillmentStatus: 'PENDING',
          idempotencyKey,
          isSimulated: process.env.APP_MODE !== 'production',
          notes: noteText,
        },
      });

      for (const ri of resolvedItems) {
        await tx.marketplaceOrderItem.create({
          data: {
            orderId: order.id,
            productId: ri.product.id,
            courseId: ri.product.course_id || null,
            productName: ri.product.name,
            productType: ri.product.product_type,
            quantity: ri.quantity,
            unitPriceMinor: ri.unitPriceMinor,
            totalPriceMinor: ri.totalPriceMinor,
          },
        });
        if (ri.product.track_inventory) {
          await tx.product.update({
            where: { id: ri.product.id },
            data: { reservedQuantity: { increment: ri.quantity } },
          });
          await tx.inventoryTransaction.create({
            data: {
              productId: ri.product.id,
              txType: 'RESERVATION',
              quantityDelta: -ri.quantity,
              stockAfter: Number(ri.product.stock_quantity),
              referenceType: 'marketplace_order',
              referenceId: order.id,
              actorId: userId,
              notes: `Reserved pending direct payment for ${orderNumber}`,
            },
          });
        }
      }

      const finalOrder = await tx.marketplaceOrder.findUnique({
        where: { id: order.id },
        include: { items: true },
      });

      await tx.notification.create({
        data: {
          academyId,
          userId,
          title: `Order ${orderNumber} Awaiting Payment Verification`,
          message: `Direct payment order of ₹${(Number(totalMinor) / 100).toLocaleString('en-IN')} (${channel}) submitted. Finance will verify payment and activate enrollment.`,
          type: 'order',
        },
      });

      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: 'ORDER_PENDING_PAYMENT',
          entityType: 'marketplace_order',
          entityId: order.id,
          audienceUserIds: [userId],
          payload: { orderId: order.id, orderNumber, totalMinor: totalMinor.toString(), currency: 'INR', paymentMethod: 'DIRECT_PAYMENT' },
        },
      });

      const responseObj = serializeBigInt({ order: finalOrder, idempotentReplay: false });
      await tx.idempotencyRecord.update({
        where: { uq_idempotency_academy_key: { academyId, idempotencyKey } },
        data: { status: 'COMPLETED', entityId: order.id, responseJson: responseObj as any },
      });
      return responseObj;
    });
  }

  /** Admin/Finance verifies a student's direct self-payment (UPI/Bank Transfer/Cash) and auto-enrolls courses. */
  async verifyDirectPayment(academyId: string, orderId: string, actorId: string, notes?: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM marketplace_orders WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
        orderId,
        academyId,
      );
      if (!rows.length) throw new NotFoundException('Order not found.');
      const order = rows[0];
      if (order.payment_method !== 'DIRECT_PAYMENT') {
        throw new BadRequestException('Only DIRECT_PAYMENT orders can be manually verified.');
      }
      if (order.status === 'COMPLETED' || order.status === 'FULFILLED') {
        return serializeBigInt({ order, idempotentReplay: true });
      }
      if (order.status !== 'PENDING_PAYMENT') {
        throw new ConflictException(`Order status ${order.status} cannot be verified.`);
      }

      const student = await tx.student.findUnique({ where: { id: order.student_id } });
      const items = await tx.marketplaceOrderItem.findMany({ where: { orderId } });
      let hasPhysical = false;

      for (const it of items) {
        const prod = await tx.product.findUnique({ where: { id: it.productId } });
        if (prod?.trackInventory) {
          hasPhysical = true;
          await tx.product.update({
            where: { id: prod.id },
            data: { stockQuantity: { decrement: it.quantity }, reservedQuantity: { decrement: it.quantity } },
          });
          await tx.inventoryTransaction.create({
            data: {
              productId: prod.id,
              txType: 'DEDUCTION',
              quantityDelta: -it.quantity,
              stockAfter: prod.stockQuantity - it.quantity,
              referenceType: 'marketplace_order',
              referenceId: order.id,
              actorId,
              notes: `Verified direct payment & fulfilled ${order.order_number}`,
            },
          });
        }
        if ((it.productType === 'COURSE' || it.productType === 'TRAINING_PROGRAM') && it.courseId && student) {
          await tx.courseEnrollment.upsert({
            where: { uq_course_enrollment_student_course: { studentId: student.id, courseId: it.courseId } },
            update: { status: 'ACTIVE', orderId: order.id },
            create: {
              academyId,
              studentId: student.id,
              courseId: it.courseId,
              orderId: order.id,
              status: 'ACTIVE',
            },
          });
          await tx.transactionalOutboxEvent.create({
            data: {
              academyId,
              eventType: 'COURSE_ENROLLED',
              entityType: 'course_enrollment',
              entityId: it.courseId,
              audienceUserIds: [student.userId],
              payload: { studentId: student.id, courseId: it.courseId, orderId: order.id },
            },
          });
        }
      }

      const verifiedNote = `${order.notes || ''}${notes?.trim() ? ` | Verified: ${notes.trim()}` : ' | Verified by Finance'}`.trim();
      const updated = await tx.marketplaceOrder.update({
        where: { id: orderId },
        data: {
          status: hasPhysical ? 'FULFILLED' : 'COMPLETED',
          fulfillmentStatus: hasPhysical ? 'DELIVERED' : 'COMPLETED',
          notes: verifiedNote,
        },
        include: { items: true },
      });

      if (student?.userId) {
        await tx.notification.create({
          data: {
            academyId,
            userId: student.userId,
            title: `Payment Verified — Order ${order.order_number}`,
            message: `Your direct payment of ₹${(Number(order.total_minor) / 100).toLocaleString('en-IN')} has been verified. Your courses are now unlocked!`,
            type: 'order',
          },
        });
      }

      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: 'ORDER_COMPLETED',
          entityType: 'marketplace_order',
          entityId: order.id,
          audienceUserIds: student?.userId ? [student.userId] : [],
          payload: { orderId: order.id, orderNumber: order.order_number, totalMinor: order.total_minor.toString(), currency: order.currency },
        },
      });

      return serializeBigInt({ order: updated, idempotentReplay: false });
    });
  }

  /** Request & approve a refund restoring exact original WalletFundingLots atomically. */
  async requestRefund(academyId: string, orderId: string, dto: { amountMinor?: number; reason: string }, userId: string) {
    const order = await this.prisma.marketplaceOrder.findFirst({ where: { id: orderId, academyId } });
    if (!order) throw new NotFoundException('Order not found.');
    const refundable = order.totalMinor - order.refundedMinor;
    const reqAmt = dto.amountMinor ? BigInt(Math.round(Number(dto.amountMinor))) : refundable;
    if (reqAmt <= 0n || reqAmt > refundable) {
      throw new BadRequestException(`Refund amount must be between 1 and ${refundable.toString()} paise.`);
    }
    const refundNumber = `RFD-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return serializeBigInt(
      await this.prisma.marketplaceRefund.create({
        data: {
          academyId,
          orderId,
          refundNumber,
          amountMinor: reqAmt,
          currency: order.currency,
          reason: dto.reason,
          status: 'REQUESTED',
          requestedById: userId,
          idempotencyKey: `refund-req-${orderId}-${crypto.randomUUID()}`,
        },
      }),
    );
  }

  async approveRefund(academyId: string, refundId: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const refRows: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM marketplace_refunds WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
        refundId,
        academyId,
      );
      if (!refRows.length) throw new NotFoundException('Refund not found.');
      const ref = refRows[0];
      if (ref.status === 'COMPLETED') return serializeBigInt({ refund: ref, idempotentReplay: true });
      if (ref.status !== 'REQUESTED') throw new BadRequestException(`Cannot approve refund in status ${ref.status}.`);

      const orderRows: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM marketplace_orders WHERE id = $1::uuid FOR UPDATE`,
        ref.order_id,
      );
      const order = orderRows[0];
      const refundAmt = BigInt(ref.amount_minor);
      const remainingRefundable = BigInt(order.total_minor) - BigInt(order.refunded_minor);
      if (refundAmt > remainingRefundable) {
        throw new BadRequestException('Refund exceeds remaining refundable order balance.');
      }

      const wallet = await tx.wallet.findUniqueOrThrow({ where: { id: order.wallet_id } });
      await tx.$queryRawUnsafe(`SELECT id FROM wallets WHERE id = $1::uuid FOR UPDATE`, wallet.id);

      const settlementAcct = await this.ledgerService.ensureSystemAccount(tx, academyId, 'COURSE_SETTLEMENT', order.currency);
      const { journal } = await this.ledgerService.postJournal(tx, {
        academyId,
        transactionType: 'MARKETPLACE_REFUND',
        businessRefType: 'marketplace_refund',
        businessRefId: ref.id,
        description: `Refund ${ref.refund_number} for order ${order.order_number}`,
        currency: order.currency,
        idempotencyKey: `refund-jrn-${ref.id}`,
        actorId,
        reversalOfId: order.ledger_transaction_id,
        entries: [
          { accountId: settlementAcct.id, entryType: 'DEBIT', amountMinor: refundAmt, memo: ref.refund_number },
          { accountId: wallet.ledgerAccountId, entryType: 'CREDIT', amountMinor: refundAmt, memo: `Restored to wallet` },
        ],
      });

      // Restore original funding lots proportionally from FundingConsumptionRecord
      const items = await tx.marketplaceOrderItem.findMany({
        where: { orderId: order.id },
        include: { consumptions: true },
      });
      let toRestore = refundAmt;
      const restoredBreakdown: any[] = [];
      for (const it of items) {
        for (const c of it.consumptions) {
          if (toRestore <= 0n) break;
          const availToRestore = c.amountMinor - c.refundedAmountMinor;
          if (availToRestore <= 0n) continue;
          const restorePart = availToRestore >= toRestore ? toRestore : availToRestore;

          const lot = await tx.walletFundingLot.findUniqueOrThrow({ where: { id: c.fundingLotId } });
          await tx.walletFundingLot.update({
            where: { id: lot.id },
            data: {
              remainingAmountMinor: { increment: restorePart },
              consumedAmountMinor: { decrement: restorePart },
              refundedAmountMinor: { increment: restorePart },
              status: 'ACTIVE',
            },
          });
          await tx.fundingConsumptionRecord.update({
            where: { id: c.id },
            data: { refundedAmountMinor: { increment: restorePart } },
          });
          await tx.sponsorshipProgram.update({
            where: { id: lot.programId },
            data: {
              utilizedAmountMinor: { decrement: restorePart },
              refundedAmountMinor: { increment: restorePart },
            },
          });
          restoredBreakdown.push({ fundingLotId: lot.id, programId: lot.programId, amountMinor: restorePart.toString() });
          toRestore -= restorePart;
        }
      }

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { availableBalanceMinor: { increment: refundAmt }, version: { increment: 1 } },
      });

      const nextRefunded = BigInt(order.refunded_minor) + refundAmt;
      const nextStatus = nextRefunded === BigInt(order.total_minor) ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
      await tx.marketplaceOrder.update({
        where: { id: order.id },
        data: { refundedMinor: nextRefunded, status: nextStatus },
      });

      if (nextStatus === 'REFUNDED') {
        await tx.courseEnrollment.updateMany({
          where: { orderId: order.id },
          data: { status: 'CANCELLED' },
        });
      }

      const updated = await tx.marketplaceRefund.update({
        where: { id: refundId },
        data: {
          status: 'COMPLETED',
          approvedById: actorId,
          ledgerTransactionId: journal.id,
          lotRestorationJson: restoredBreakdown,
          completedAt: new Date(),
        },
      });

      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: 'REFUND_COMPLETED',
          entityType: 'marketplace_refund',
          entityId: refundId,
          payload: { orderId: order.id, refundNumber: ref.refund_number, amountMinor: refundAmt.toString() },
        },
      });

      return serializeBigInt({ refund: updated, journalId: journal.id, restoredBreakdown, idempotentReplay: false });
    });
  }

  async listOrders(academyId: string, user: any, studentId?: string) {
    let scopedStudentId = studentId;
    if (user.role === 'STUDENT') {
      const s = await this.prisma.student.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!s) return [];
      scopedStudentId = s.id;
    } else if (user.role === 'PARENT') {
      if (!scopedStudentId) return [];
      const link = await this.prisma.parentStudentLink.findFirst({
        where: { academyId, studentId: scopedStudentId, status: 'active', isVerified: true, deletedAt: null, parent: { userId: user.id } },
      });
      if (!link) throw new ForbiddenException('Not authorized to view this student orders.');
    }
    return serializeBigInt(
      await this.prisma.marketplaceOrder.findMany({
        where: { academyId, ...(scopedStudentId ? { studentId: scopedStudentId } : {}) },
        include: {
          student: { include: { user: { select: { firstName: true, lastName: true } } } },
          items: { include: { consumptions: { include: { fundingLot: { include: { program: { select: { name: true, code: true } } } } } } } },
          refunds: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
    );
  }

  async listMyEnrollments(academyId: string, userId: string) {
    const student = await this.prisma.student.findFirst({ where: { academyId, userId, deletedAt: null } });
    if (!student) return [];
    return serializeBigInt(
      await this.prisma.courseEnrollment.findMany({
        where: { academyId, studentId: student.id, status: { in: ['ACTIVE', 'COMPLETED'] } },
        include: { course: true },
        orderBy: { enrolledAt: 'desc' },
      }),
    );
  }

  /** Instructor/Admin view of enrolled students — exposes ZERO wallet/sponsor data. */
  async listTutorEnrollments(academyId: string, userId: string, role: string) {
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: {
        academyId,
        status: { in: ['ACTIVE', 'COMPLETED'] },
        ...(role === 'TEACHER'
          ? {
              course: {
                subjects: {
                  some: {
                    teacherSubjects: {
                      some: { teacher: { userId, deletedAt: null } },
                    },
                  },
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        courseId: true,
        studentId: true,
        status: true,
        progressPercent: true,
        enrolledAt: true,
        completedAt: true,
        course: { select: { id: true, name: true, code: true, category: true, deliveryMode: true, skillTags: true } },
        student: {
          select: {
            id: true,
            admissionNumber: true,
            grade: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
      take: 200,
    });
    return enrollments;
  }

  async rejectRefund(academyId: string, refundId: string, reason: string, actorId: string) {
    const ref = await this.prisma.marketplaceRefund.findFirst({ where: { id: refundId, academyId } });
    if (!ref) throw new NotFoundException('Refund request not found.');
    if (ref.status !== 'REQUESTED') {
      throw new BadRequestException(`Cannot reject refund in status "${ref.status}".`);
    }
    const updated = await this.prisma.marketplaceRefund.update({
      where: { id: refundId },
      data: { status: 'REJECTED', approvedById: actorId, completedAt: new Date() },
    });
    await this.prisma.auditLog.create({
      data: {
        academyId,
        actorId,
        action: 'MARKETPLACE_REFUND_REJECTED',
        entityType: 'marketplace_refund',
        entityId: refundId,
        changes: { reason: reason || 'Rejected by finance administrator' },
      },
    });
    return serializeBigInt(updated);
  }
}
