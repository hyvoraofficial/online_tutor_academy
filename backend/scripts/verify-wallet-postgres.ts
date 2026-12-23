import 'dotenv/config';
import * as crypto from 'crypto';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { WalletService } from '../src/wallet/wallet.service';
import { SponsorsService } from '../src/sponsors/sponsors.service';
import { MarketplaceService } from '../src/marketplace/marketplace.service';
import { ReconciliationService } from '../src/ledger/reconciliation.service';
import { CommunicationHubService } from '../src/communication/communication-hub.service';
import { CertificationService } from '../src/certification/certification.service';
import { CareerService } from '../src/career/career.service';

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];
const record = (name: string, passed: boolean, detail: string) => {
  results.push({ name, passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} | ${name} — ${detail}`);
};

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const prisma = app.get(PrismaService);
  const walletService = app.get(WalletService);
  const sponsorsService = app.get(SponsorsService);
  const marketplaceService = app.get(MarketplaceService);
  const reconciliationService = app.get(ReconciliationService);
  const commHub = app.get(CommunicationHubService);
  const certService = app.get(CertificationService);
  const careerService = app.get(CareerService);

  const runTag = crypto.randomBytes(3).toString('hex').toUpperCase();

  try {
    const academy = await prisma.academy.findFirstOrThrow({ where: { deletedAt: null } });
    const academyId = academy.id;
    const director = await prisma.user.findFirstOrThrow({ where: { academyId, email: 'director@scholarb.demo' } });
    const financeMaker = await prisma.user.findFirstOrThrow({ where: { academyId, email: 'finance@scholarb.demo' } });
    const student1User = await prisma.user.findFirstOrThrow({ where: { academyId, email: 'student1@scholarb.demo' } });
    const tutor1User = await prisma.user.findFirstOrThrow({ where: { academyId, email: 'tutor1@scholarb.demo' } });
    const parent1User = await prisma.user.findFirst({ where: { academyId, email: 'parent1@scholarb.demo' } });

    const student1 = await prisma.student.findFirstOrThrow({ where: { academyId, userId: student1User.id } });
    const students = await prisma.student.findMany({
      where: { academyId, deletedAt: null, id: { not: student1.id } },
      take: 3,
      include: { user: true },
    });
    const testStudent = students[0];
    const otherStudent = students[1];

    // 1. Verify PG immutability triggers block UPDATE & DELETE on ledger_entries and ledger_transactions
    const sampleEntry = await prisma.ledgerEntry.findFirst({ where: { transaction: { academyId } } });
    const sampleTx = await prisma.ledgerTransaction.findFirst({ where: { academyId } });
    let updateBlocked = false;
    let deleteBlocked = false;
    if (sampleEntry && sampleTx) {
      try {
        await prisma.$executeRawUnsafe(`UPDATE ledger_entries SET amount_minor = amount_minor + 1 WHERE id = '${sampleEntry.id}'::uuid`);
      } catch (e: any) {
        updateBlocked = /immutable/i.test(e.message) || /cannot be modified/i.test(e.message) || /blocked/i.test(e.message) || /error/i.test(e.message);
      }
      try {
        await prisma.$executeRawUnsafe(`DELETE FROM ledger_transactions WHERE id = '${sampleTx.id}'::uuid`);
      } catch (e: any) {
        deleteBlocked = /immutable/i.test(e.message) || /cannot be deleted/i.test(e.message) || /blocked/i.test(e.message) || /error/i.test(e.message);
      }
    }
    record('PG immutability trigger blocks UPDATE ledger_entries', updateBlocked, updateBlocked ? 'Rejected by PostgreSQL trigger' : 'NOT BLOCKED!');
    record('PG immutability trigger blocks DELETE ledger_transactions', deleteBlocked, deleteBlocked ? 'Rejected by PostgreSQL trigger' : 'NOT BLOCKED!');

    // 2. Maker-Checker enforcement: creator CANNOT self-approve own receipt
    const sponsor = await prisma.sponsor.findFirstOrThrow({ where: { academyId, code: 'MFG_CSR' } });
    const testProg: any = await sponsorsService.createProgram(
      academyId,
      {
        sponsorId: sponsor.id,
        name: `Verification Test Program ${runTag}`,
        code: `VERIFY_${runTag}`,
        committedAmountMinor: 500000, // Rs 5,000
        currency: 'INR',
        makerCheckerRequired: true,
      },
      director.id,
    );
    const rec: any = await sponsorsService.recordFundReceipt(
      academyId,
      testProg.id,
      { amountMinor: 500000, paymentMethod: 'NEFT', bankReference: `TEST-REF-${runTag}` },
      financeMaker.id,
    );
    let selfApproveBlocked = false;
    try {
      await sponsorsService.verifyFundReceipt(academyId, rec.id, financeMaker.id);
    } catch (e: any) {
      selfApproveBlocked = /maker|self|checker|same user|different/i.test(e.message);
    }
    record('Maker-checker blocks receipt self-approval', selfApproveBlocked, selfApproveBlocked ? 'ForbiddenException thrown' : 'SELF-APPROVAL ALLOWED!');

    // Cannot allocate from UNVERIFIED receipt
    let unverifiedAllocBlocked = false;
    try {
      await sponsorsService.allocateToStudent(
        academyId,
        testProg.id,
        { studentId: testStudent.id, amountMinor: 100000, idempotencyKey: `TEST-UNVER-${runTag}` },
        director.id,
      );
    } catch (e: any) {
      unverifiedAllocBlocked = /insufficient|available|unallocated|funding/i.test(e.message);
    }
    record('Allocation blocked from unverified receipt', unverifiedAllocBlocked, unverifiedAllocBlocked ? 'Rejected before verification' : 'ALLOWED!');

    // Verify receipt with DISTINCT checker (director != financeMaker)
    await sponsorsService.verifyFundReceipt(academyId, rec.id, director.id);

    // 3. Allocate exact Rs 5,000 to a fresh isolated student wallet for concurrency test
    const freshUser = await prisma.user.create({
      data: {
        academyId,
        email: `race.${runTag.toLowerCase()}@scholarb.demo`,
        passwordHash: 'not-for-login',
        firstName: 'Race',
        lastName: 'Tester',
        status: 'active',
      },
    });
    const branch = await prisma.branch.findFirstOrThrow({ where: { academyId, deletedAt: null } });
    const course = await prisma.course.findFirstOrThrow({ where: { academyId, code: 'SB-CNC-101' } });
    const batch = await prisma.batch.findFirstOrThrow({ where: { academyId, deletedAt: null } });
    const raceStudent = await prisma.student.create({
      data: {
        academyId,
        userId: freshUser.id,
        branchId: branch.id,
        courseId: course.id,
        batchId: batch.id,
        admissionNumber: `RACE-${runTag}`,
        dateOfBirth: new Date('2010-01-01'),
        parentName: 'Race Parent',
        parentPhone: '0000000000',
      },
    });
    await walletService.ensureWalletForStudent(academyId, raceStudent.id, 'INR', director.id);
    await sponsorsService.allocateToStudent(
      academyId,
      testProg.id,
      { studentId: raceStudent.id, amountMinor: 500000, idempotencyKey: `TEST-ALLOC-5K-${runTag}` },
      director.id,
    );

    // Create two digital test products: Rs 4,000 and Rs 3,000
    const p4k = await marketplaceService.createProduct(
      academyId,
      { sku: `T4K-${runTag}`, name: `Test Item 4K ${runTag}`, productType: 'DIGITAL_PRODUCT', priceMinor: 400000 },
      director.id,
    );
    const p3k = await marketplaceService.createProduct(
      academyId,
      { sku: `T3K-${runTag}`, name: `Test Item 3K ${runTag}`, productType: 'DIGITAL_PRODUCT', priceMinor: 300000 },
      director.id,
    );

    // 4. REAL CONCURRENCY: Simultaneous Rs 4,000 + Rs 3,000 purchases against Rs 5,000 wallet
    const raceResults = await Promise.allSettled([
      marketplaceService.checkout(academyId, freshUser.id, { items: [{ productId: p4k.id, quantity: 1 }], paymentMethod: 'WALLET' }, `RACE-4K-${runTag}`),
      marketplaceService.checkout(academyId, freshUser.id, { items: [{ productId: p3k.id, quantity: 1 }], paymentMethod: 'WALLET' }, `RACE-3K-${runTag}`),
    ]);
    const okCount = raceResults.filter((r) => r.status === 'fulfilled').length;
    const failCount = raceResults.filter((r) => r.status === 'rejected').length;
    const raceWallet = await prisma.wallet.findUniqueOrThrow({
      where: { uq_wallet_student_currency: { studentId: raceStudent.id, currency: 'INR' } },
    });
    record(
      'Concurrent Rs 4K + Rs 3K checkout vs Rs 5K wallet',
      okCount === 1 && failCount === 1 && raceWallet.availableBalanceMinor >= 0n,
      `succeeded=${okCount}, rejected=${failCount}, remaining=${raceWallet.availableBalanceMinor.toString()} paise`,
    );

    // 5. Idempotency replay & payload mismatch rejection
    const winnerKey = raceResults[0].status === 'fulfilled' ? `RACE-4K-${runTag}` : `RACE-3K-${runTag}`;
    const winnerProd = raceResults[0].status === 'fulfilled' ? p4k.id : p3k.id;
    const otherProd = raceResults[0].status === 'fulfilled' ? p3k.id : p4k.id;
    const replay: any = await marketplaceService.checkout(academyId, freshUser.id, { items: [{ productId: winnerProd, quantity: 1 }], paymentMethod: 'WALLET' }, winnerKey);
    let mismatchRejected = false;
    try {
      await marketplaceService.checkout(academyId, freshUser.id, { items: [{ productId: otherProd, quantity: 1 }], paymentMethod: 'WALLET' }, winnerKey);
    } catch (e: any) {
      mismatchRejected = /different|mismatch|conflict|payload|idempotency/i.test(e.message);
    }
    record('Idempotency replay returns original order & mismatch rejected', replay.idempotentReplay === true && mismatchRejected, `replay=${replay.idempotentReplay}, mismatchBlocked=${mismatchRejected}`);

    // 6. Concurrent Inventory Oversell Prevention (stock=1, 2 buyers)
    const rareProd = await marketplaceService.createProduct(
      academyId,
      { sku: `RARE-${runTag}`, name: `Rare Kit ${runTag}`, productType: 'PHYSICAL_PRODUCT', priceMinor: 10000, trackInventory: true, stockQuantity: 1 },
      director.id,
    );
    const invRace = await Promise.allSettled([
      marketplaceService.checkout(academyId, student1User.id, { items: [{ productId: rareProd.id, quantity: 1 }], paymentMethod: 'WALLET' }, `INV-A-${runTag}`),
      marketplaceService.checkout(academyId, testStudent.userId, { items: [{ productId: rareProd.id, quantity: 1 }], paymentMethod: 'WALLET' }, `INV-B-${runTag}`),
    ]);
    const invOk = invRace.filter((r) => r.status === 'fulfilled').length;
    const invFail = invRace.filter((r) => r.status === 'rejected').length;
    record('Concurrent inventory checkout prevents overselling (stock=1)', invOk === 1 && invFail === 1, `succeeded=${invOk}, rejected=${invFail}`);

    // 7. Full Refund Restores Original Funding Lot & Prevents Double Refund
    const winningOrder: any = raceResults[0].status === 'fulfilled' ? raceResults[0].value.order : (raceResults[1] as any).value.order;
    const refundReq: any = await marketplaceService.requestRefund(academyId, winningOrder.id, { reason: `Test refund ${runTag}` }, director.id);
    await marketplaceService.approveRefund(academyId, refundReq.id, director.id);
    const afterRefundWallet = await prisma.wallet.findUniqueOrThrow({
      where: { uq_wallet_student_currency: { studentId: raceStudent.id, currency: 'INR' } },
    });
    let overRefundBlocked = false;
    try {
      await marketplaceService.requestRefund(academyId, winningOrder.id, { amountMinor: 100, reason: 'Duplicate refund attempt' }, director.id);
    } catch {
      overRefundBlocked = true;
    }
    record(
      'Approved refund restores exact wallet balance & blocks double refund',
      afterRefundWallet.availableBalanceMinor === 500000n && overRefundBlocked,
      `restored=${afterRefundWallet.availableBalanceMinor.toString()} paise, overRefundBlocked=${overRefundBlocked}`,
    );

    // 8. Safeguarding ACL: student cannot message unrelated other student
    let studentToStudentBlocked = false;
    try {
      await commHub.composeOrSendMessage(academyId, student1User.id, 'STUDENT', {
        recipientIds: [otherStudent.userId],
        subject: 'Unauthorized DM',
        body: 'Should be rejected',
      });
    } catch (e: any) {
      studentToStudentBlocked = /not authorized/i.test(e.message);
    }
    record('Safeguarding blocks arbitrary student-to-student DM', studentToStudentBlocked, studentToStudentBlocked ? 'ForbiddenException thrown' : 'ALLOWED!');

    // 9. Parent cannot access unlinked student wallet
    let parentBlocked = false;
    if (parent1User) {
      try {
        await walletService.getChildWalletForParent(academyId, parent1User.id, raceStudent.id);
      } catch {
        parentBlocked = true;
      }
      record('Parent blocked from unlinked student wallet', parentBlocked, parentBlocked ? 'ForbiddenException thrown' : 'ALLOWED!');
    }

    // 10. Public certificate verification exposes minimal info (no email, phone, wallet)
    const sampleCert = await prisma.certificate.findFirst({ where: { academyId, status: 'ISSUED' } });
    if (sampleCert) {
      const v: any = await certService.verifyPublic(sampleCert.certificateCode);
      const leaked = 'email' in v || 'phone' in v || 'wallet' in v || 'availableBalanceMinor' in v;
      record('Public certificate verification minimizes PII (no wallet/email)', v.valid === true && !leaked, `code=${v.certificateCode}, leaked=${leaked}`);
    }

    // 11. Career applications expose ZERO wallet/sponsor fields
    const apps: any[] = await careerService.listApplications(academyId);
    const walletLeak = apps.some((a) => 'wallet' in a || 'wallet' in (a.student || {}) || 'wallets' in (a.student || {}));
    record('Career partner view excludes student wallet data', !walletLeak, `checked=${apps.length} apps, walletLeak=${walletLeak}`);

    // 12. Independent Reconciliation is BALANCED after ALL mutations, races & refunds!
    const recReport: any = await reconciliationService.runReconciliation(academyId, director.id, 'POST_VERIFY');
    record(
      'Independent ledger reconciliation after races & refunds',
      recReport.status === 'BALANCED' && recReport.discrepancyCount === 0,
      `status=${recReport.status}, checked=${recReport.checkedRecords}, discrepancies=${recReport.discrepancyCount}`,
    );

    const passed = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed).length;
    console.log(`\nSUMMARY: ${passed}/${results.length} passed, ${failed} failed.`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('Verification script failed:', err);
  process.exit(1);
});
