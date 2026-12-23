import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { WalletService } from '../src/wallet/wallet.service';
import { SponsorsService } from '../src/sponsors/sponsors.service';
import { MarketplaceService } from '../src/marketplace/marketplace.service';
import { ReconciliationService } from '../src/ledger/reconciliation.service';
import { CertificationService } from '../src/certification/certification.service';
import { CareerService } from '../src/career/career.service';
import { CommunicationHubService } from '../src/communication/communication-hub.service';

async function main() {
  console.log('Bootstrapping ScholarB Academy Wallet Ecosystem seed (demo mode)...');
  if (process.env.APP_MODE === 'production') {
    throw new Error('Refusing to run demo wallet seed when APP_MODE=production.');
  }

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService);
    const walletService = app.get(WalletService);
    const sponsorsService = app.get(SponsorsService);
    const marketplaceService = app.get(MarketplaceService);
    const reconciliationService = app.get(ReconciliationService);
    const certService = app.get(CertificationService);
    const careerService = app.get(CareerService);
    const commHub = app.get(CommunicationHubService);

    const academy = await prisma.academy.findFirst({ where: { deletedAt: null } });
    if (!academy) throw new Error('Academy not found. Run base seed first.');
    const academyId = academy.id;

    const branch = await prisma.branch.findFirst({ where: { academyId, deletedAt: null }, orderBy: { createdAt: 'asc' } });
    if (!branch) throw new Error('Branch not found.');

    const director = await prisma.user.findFirst({ where: { academyId, email: 'director@scholarb.demo' } });
    const tutor1User = await prisma.user.findFirst({ where: { academyId, email: 'tutor1@scholarb.demo' } });
    const student1User = await prisma.user.findFirst({ where: { academyId, email: 'student1@scholarb.demo' } });
    const parent1User = await prisma.user.findFirst({ where: { academyId, email: 'parent1@scholarb.demo' } });
    if (!director || !tutor1User || !student1User) {
      throw new Error('Required demo users (director/tutor1/student1) missing.');
    }

    // Ensure secondary Finance Maker user so Maker-Checker self-approval block is always satisfied
    let financeMaker = await prisma.user.findFirst({ where: { academyId, email: 'finance@scholarb.demo' } });
    if (!financeMaker) {
      const adminRole = await prisma.role.findFirst({ where: { code: 'ACADEMY_ADMIN', deletedAt: null } });
      const hash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'ScholarB!Admin2026', 12);
      financeMaker = await prisma.user.create({
        data: {
          academyId,
          email: 'finance@scholarb.demo',
          passwordHash: hash,
          firstName: 'Kavya',
          lastName: 'Finance',
          status: 'active',
          isEmailVerified: true,
        },
      });
      if (adminRole) {
        await prisma.userRole.create({
          data: { academyId, userId: financeMaker.id, roleId: adminRole.id },
        });
      }
      console.log('Created secondary finance maker account: finance@scholarb.demo');
    }

    // 1. Idempotent wallet backfill for ALL existing students
    const backfill = await walletService.backfillAllStudentWallets(academyId, 'INR', director.id);
    console.log('Wallet backfill:', backfill);

    // 2. Check / Create Sponsors & Programs
    let stemSponsor = await prisma.sponsor.findFirst({ where: { academyId, code: 'MFG_CSR' } });
    if (!stemSponsor) {
      stemSponsor = await sponsorsService.createSponsor(
        academyId,
        {
          name: 'Precision Manufacturing Corp (CSR)',
          code: 'MFG_CSR',
          sponsorType: 'corporate',
          registrationNo: 'CSR-IN-2026-8812',
          contactPerson: 'Arjun Mehta',
          email: 'csr@precisionmfg.example',
          phone: '+91-9876500101',
          address: 'Bengaluru Industrial Park, Karnataka',
          notes: 'Demo CSR sponsor funding STEM, CNC, 3D printing, and general skill education.',
        },
        director.id,
      ) as any;
    }

    let musicSponsor = await prisma.sponsor.findFirst({ where: { academyId, code: 'MUSIC_FDN' } });
    if (!musicSponsor) {
      musicSponsor = await sponsorsService.createSponsor(
        academyId,
        {
          name: 'National Music & Arts Foundation',
          code: 'MUSIC_FDN',
          sponsorType: 'foundation',
          registrationNo: 'FDN-MUS-2026-4410',
          contactPerson: 'Meera Iyer',
          email: 'grants@musicarts.example',
          phone: '+91-9876500102',
          address: 'Chennai, Tamil Nadu',
          notes: 'Restricted grants exclusively for music courses and instruments.',
        },
        director.id,
      ) as any;
    }

    // Program 1: Rs 10,00,000 General/STEM Sponsor Program (100 students x Rs 10,000)
    let stemProgram = await prisma.sponsorshipProgram.findFirst({ where: { academyId, code: 'SCHOLARB-STEM-2026' } });
    if (!stemProgram) {
      const created: any = await sponsorsService.createProgram(
        academyId,
        {
          sponsorId: stemSponsor!.id,
          name: 'ScholarB Future Skills Grant 2026',
          code: 'SCHOLARB-STEM-2026',
          description: 'INR 10,00,000 CSR grant funding 100 students with INR 10,000 each for approved ScholarB courses, books & training kits.',
          currency: 'INR',
          committedAmountMinor: 100000000, // Rs 10,00,000
          maxPerStudentMinor: 1000000, // Rs 10,000
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 365 * 86400_000).toISOString(),
          expiryPolicy: 'RETURN_TO_SPONSOR_POOL',
          refundPolicy: 'RESTORE_TO_ORIGINAL_LOT',
          makerCheckerRequired: true,
          allowedCategories: [],
        },
        director.id,
      );
      stemProgram = created;
    }

    // Record & Verify Rs 10,00,000 receipt (strict maker != checker)
    let mainReceipt = await prisma.sponsorFundReceipt.findFirst({
      where: { academyId, bankReference: 'NEFT-MFG-2026-001000' },
    });
    if (!mainReceipt) {
      const recRes: any = await sponsorsService.recordFundReceipt(
        academyId,
        stemProgram!.id,
        {
          amountMinor: 100000000, // Rs 10,00,000
          currency: 'INR',
          paymentMethod: 'NEFT',
          bankReference: 'NEFT-MFG-2026-001000',
          bankStatementRef: 'STMT-2026-DEMO-01',
          remarks: 'Verified DEMO receipt of Rs 10,00,000 CSR grant (synthetic isolated demo data).',
        },
        financeMaker.id,
      );
      mainReceipt = recRes;
    }
    if (mainReceipt && mainReceipt.status === 'PENDING_VERIFICATION') {
      await sponsorsService.verifyFundReceipt(academyId, mainReceipt.id, director.id);
      console.log('Verified Rs 10,00,000 receipt via director (checker != finance maker).');
    }

    // Bulk allocate Rs 10,000 x 100 students (including student1)
    const existingAllocs = await prisma.sponsorAllocation.count({
      where: { academyId, programId: stemProgram!.id },
    });
    const allStudents = await prisma.student.findMany({
      where: { academyId, deletedAt: null },
      include: { user: { select: { email: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const student1 = allStudents.find((s) => s.user.email === 'student1@scholarb.demo');
    const student2 = allStudents.find((s) => s.user.email !== 'student1@scholarb.demo');
    if (!student1) throw new Error('student1 profile not found.');

    const selected100 = [
      student1,
      ...allStudents.filter((s) => s.id !== student1.id).slice(0, 99),
    ];

    if (existingAllocs === 0) {
      const bulkRes: any = await sponsorsService.bulkAllocate(
        academyId,
        stemProgram!.id,
        {
          idempotencyKey: 'SEED-BULK-SCHOLARB-STEM-2026',
          studentIds: selected100.map((s) => s.id),
          amountPerStudentMinor: 1000000, // Rs 10,000
          reason: 'Initial cohort allocation: Rs 10,000 x 100 students = Rs 10,00,000',
        },
        director.id,
      );
      console.log('Bulk allocation complete:', bulkRes.job?.status, 'completed:', bulkRes.job?.completedCount);
    }

    // Program 2 & 3: Restricted programs for multi-lot spending policy showcase on student2
    if (student2) {
      let cncProg = await prisma.sponsorshipProgram.findFirst({ where: { academyId, code: 'SCHOLARB-CNC-2026' } });
      if (!cncProg) {
        cncProg = await sponsorsService.createProgram(
          academyId,
          {
            sponsorId: stemSponsor!.id,
            name: 'CNC & 3D Printing Restricted Grant',
            code: 'SCHOLARB-CNC-2026',
            description: 'Strictly restricted to CNC and 3D Printing courses/kits.',
            currency: 'INR',
            committedAmountMinor: 500000,
            startDate: new Date().toISOString(),
            endDate: new Date(Date.now() + 180 * 86400_000).toISOString(),
            allowedCategories: ['CNC', '3D_PRINTING'],
          },
          director.id,
        ) as any;
        const r: any = await sponsorsService.recordFundReceipt(
          academyId,
          cncProg!.id,
          { amountMinor: 500000, paymentMethod: 'RTGS', bankReference: 'RTGS-CNC-RESTRICTED-01' },
          financeMaker.id,
        );
        await sponsorsService.verifyFundReceipt(academyId, r.id, director.id);
        await sponsorsService.allocateToStudent(
          academyId,
          cncProg!.id,
          { studentId: student2.id, amountMinor: 500000, idempotencyKey: 'SEED-ALLOC-CNC-S2' },
          director.id,
        );
      }

      let musicProg = await prisma.sponsorshipProgram.findFirst({ where: { academyId, code: 'SCHOLARB-MUSIC-2026' } });
      if (!musicProg) {
        musicProg = await sponsorsService.createProgram(
          academyId,
          {
            sponsorId: musicSponsor!.id,
            name: 'Music Arts Restricted Grant',
            code: 'SCHOLARB-MUSIC-2026',
            description: 'Strictly restricted to Music courses.',
            currency: 'INR',
            committedAmountMinor: 300000,
            startDate: new Date().toISOString(),
            endDate: new Date(Date.now() + 120 * 86400_000).toISOString(),
            allowedCategories: ['MUSIC'],
          },
          director.id,
        ) as any;
        const r: any = await sponsorsService.recordFundReceipt(
          academyId,
          musicProg!.id,
          { amountMinor: 300000, paymentMethod: 'UPI', bankReference: 'UPI-MUSIC-RESTRICTED-01' },
          financeMaker.id,
        );
        await sponsorsService.verifyFundReceipt(academyId, r.id, director.id);
        await sponsorsService.allocateToStudent(
          academyId,
          musicProg!.id,
          { studentId: student2.id, amountMinor: 300000, idempotencyKey: 'SEED-ALLOC-MUS-S2' },
          director.id,
        );
      }
    }

    // 3. Create Product Categories
    const categoryDefs = [
      { code: 'CNC', name: 'CNC & Manufacturing', description: 'CNC cutting, machining, CAD & manufacturing' },
      { code: '3D_PRINTING', name: '3D Printing & Fabrication', description: 'Additive manufacturing & digital prototyping' },
      { code: 'MUSIC', name: 'Music & Performing Arts', description: 'Guitar, piano, vocals & music production' },
      { code: 'PROGRAMMING', name: 'Software & Robotics', description: 'Coding, web development & robotics' },
      { code: 'BOOKS', name: 'Books & Study Materials', description: 'Textbooks, handbooks & digital guides' },
      { code: 'KITS', name: 'Training Kits & Equipment', description: 'Physical starter kits & lab supplies' },
    ];
    const cats: Record<string, any> = {};
    for (const def of categoryDefs) {
      let existing = await prisma.productCategory.findFirst({ where: { academyId, code: def.code } });
      if (!existing) existing = await marketplaceService.createCategory(academyId, def);
      cats[def.code] = existing;
    }

    // 4. Create Skill Development Courses
    const courseDefs = [
      {
        code: 'SB-CNC-101',
        name: 'CNC Cutting & Manufacturing',
        category: 'CNC',
        deliveryMode: 'HYBRID',
        priceMinor: 300000n,
        skillTags: ['CNC', 'Manufacturing', 'CAD', 'G-Code'],
        description: 'Hands-on precision CNC cutting, G-code programming, machine safety, and CAD toolpaths.',
      },
      {
        code: 'SB-3DP-102',
        name: '3D Printing & Digital Fabrication',
        category: '3D_PRINTING',
        deliveryMode: 'HYBRID',
        priceMinor: 250000n,
        skillTags: ['3D Printing', 'CAD', 'Prototyping'],
        description: 'Design, slice, calibrate, and fabricate industrial prototypes using FDM 3D printers.',
      },
      {
        code: 'SB-MUS-103',
        name: 'Acoustic Guitar Foundations',
        category: 'MUSIC',
        deliveryMode: 'ONLINE',
        priceMinor: 400000n,
        skillTags: ['Guitar', 'Music Theory', 'Rhythm'],
        description: 'Structured 12-week acoustic guitar course covering chords, strumming, and performance.',
      },
      {
        code: 'SB-PRG-104',
        name: 'Python Web Development Bootcamp',
        category: 'PROGRAMMING',
        deliveryMode: 'ONLINE',
        priceMinor: 350000n,
        skillTags: ['Python', 'APIs', 'Web Development'],
        description: 'Build production REST APIs and full-stack web apps using Python.',
      },
    ];

    const courses: Record<string, any> = {};
    for (const c of courseDefs) {
      let row = await prisma.course.findFirst({ where: { academyId, code: c.code, deletedAt: null } });
      if (!row) {
        row = await prisma.course.create({
          data: {
            academyId,
            branchId: branch.id,
            code: c.code,
            name: c.name,
            description: c.description,
            category: c.category,
            deliveryMode: c.deliveryMode,
            priceMinor: c.priceMinor,
            currency: 'INR',
            capacity: 150,
            skillTags: c.skillTags,
            duration: '3 months',
            status: 'active',
          },
        });
      }
      courses[c.code] = row;
    }

    // Link tutor1 to CNC course subject so tutor1 genuinely sees enrolled students in /tutor/courses
    const tutor1 = await prisma.teacher.findFirst({ where: { academyId, userId: tutor1User.id, deletedAt: null } });
    if (tutor1) {
      let cncSub = await prisma.subject.findFirst({ where: { academyId, courseId: courses['SB-CNC-101'].id, code: 'CNC-LAB' } });
      if (!cncSub) {
        cncSub = await prisma.subject.create({
          data: {
            academyId,
            courseId: courses['SB-CNC-101'].id,
            code: 'CNC-LAB',
            name: 'CNC Machining Lab',
          },
        });
      }
      const existingTS = await prisma.teacherSubject.findFirst({
        where: { academyId, teacherId: tutor1.id, subjectId: cncSub.id },
      });
      if (!existingTS) {
        const defaultBatch = await prisma.batch.findFirst({ where: { academyId, deletedAt: null }, orderBy: { createdAt: 'asc' } });
        if (defaultBatch) {
          await prisma.teacherSubject.create({
            data: {
              academyId,
              branchId: branch.id,
              courseId: courses['SB-CNC-101'].id,
              batchId: defaultBatch.id,
              teacherId: tutor1.id,
              subjectId: cncSub.id,
            },
          });
        }
      }
    }

    // 5. Create Marketplace Products (courses + physical kits/books + digital ebook)
    const productDefs = [
      { sku: 'PRD-CNC-101', name: 'CNC Cutting & Manufacturing', productType: 'COURSE', categoryId: cats.CNC.id, courseId: courses['SB-CNC-101'].id, priceMinor: 300000, description: 'Full access to CNC Cutting & Manufacturing LMS course, live lab sessions, and certification eligibility.' },
      { sku: 'PRD-3DP-102', name: '3D Printing & Digital Fabrication', productType: 'COURSE', categoryId: cats['3D_PRINTING'].id, courseId: courses['SB-3DP-102'].id, priceMinor: 250000, description: 'Complete additive manufacturing course with CAD files and project review.' },
      { sku: 'PRD-MUS-103', name: 'Acoustic Guitar Foundations', productType: 'COURSE', categoryId: cats.MUSIC.id, courseId: courses['SB-MUS-103'].id, priceMinor: 400000, description: 'Live & recorded guitar lessons with instructor feedback.' },
      { sku: 'PRD-PRG-104', name: 'Python Web Development Bootcamp', productType: 'COURSE', categoryId: cats.PROGRAMMING.id, courseId: courses['SB-PRG-104'].id, priceMinor: 350000, description: 'Practical Python & backend development training.' },
      { sku: 'KIT-CNC-001', name: 'CNC Safety & Starter Tool Kit', productType: 'PHYSICAL_PRODUCT', categoryId: cats.KITS.id, priceMinor: 120000, trackInventory: true, stockQuantity: 25, description: 'Safety goggles, calipers, clamps & sample aluminum blanks.' },
      { sku: 'KIT-3DP-002', name: '3D Printing PLA Filament Pack (1kg)', productType: 'PHYSICAL_PRODUCT', categoryId: cats.KITS.id, priceMinor: 85000, trackInventory: true, stockQuantity: 40, description: 'High-precision 1.75mm PLA filament spool.' },
      { sku: 'BOOK-CAD-001', name: 'Engineering Drawing & CAD Handbook', productType: 'PHYSICAL_PRODUCT', categoryId: cats.BOOKS.id, priceMinor: 50000, trackInventory: true, stockQuantity: 50, description: 'Printed ScholarB technical reference manual.' },
      { sku: 'DIG-CNC-EBOOK', name: 'CNC G-Code Quick Reference eBook', productType: 'DIGITAL_PRODUCT', categoryId: cats.BOOKS.id, priceMinor: 30000, description: 'Downloadable G-Code & M-Code workshop reference guide.' },
    ];
    const products: Record<string, any> = {};
    for (const p of productDefs) {
      let existing = await prisma.product.findFirst({ where: { academyId, sku: p.sku } });
      if (!existing) existing = await marketplaceService.createProduct(academyId, p, director.id);
      products[p.sku] = existing;
    }

    // 6. Execute REAL Rs 3,000 CNC course purchase for student1 (wallet Rs 10,000 -> Rs 7,000)
    const cncCheckout: any = await marketplaceService.checkout(
      academyId,
      student1User.id,
      { items: [{ productId: products['PRD-CNC-101'].id, quantity: 1 }], paymentMethod: 'WALLET' },
      'SEED-CHECKOUT-S1-CNC-101',
    );
    console.log('student1 CNC purchase:', cncCheckout.order?.orderNumber, 'replay:', cncCheckout.idempotentReplay);

    // 7. Execute REAL Rs 500 physical book reservation for student1 (WalletHold: available Rs 6,500, reserved Rs 500)
    const bookCheckout: any = await marketplaceService.checkout(
      academyId,
      student1User.id,
      { items: [{ productId: products['BOOK-CAD-001'].id, quantity: 1 }], paymentMethod: 'WALLET' },
      'SEED-CHECKOUT-S1-BOOK-001',
    );
    console.log('student1 Book reservation:', bookCheckout.order?.orderNumber, 'status:', bookCheckout.order?.status);

    // Update student1 CNC enrollment progress to 92% to satisfy certificate eligibility genuinely
    await prisma.courseEnrollment.updateMany({
      where: { academyId, studentId: student1.id, courseId: courses['SB-CNC-101'].id },
      data: { progressPercent: 92, status: 'COMPLETED', completedAt: new Date() },
    });

    // 8. Certificate Template & Issued Certificate
    let template = await prisma.certificateTemplate.findFirst({ where: { academyId } });
    if (!template) {
      template = await certService.createTemplate(academyId, {
        name: 'ScholarB Skill Mastery Certificate',
        description: 'Official ScholarB Academy credential for completed skill & vocational courses.',
      });
    }
    const existingCert = await prisma.certificate.findUnique({
      where: { uq_certificate_student_course: { studentId: student1.id, courseId: courses['SB-CNC-101'].id } },
    });
    if (!existingCert) {
      const issued = await certService.issueCertificate(
        academyId,
        {
          studentId: student1.id,
          courseId: courses['SB-CNC-101'].id,
          templateId: template.id,
          skillsAchieved: ['CNC', 'Manufacturing', 'CAD', 'G-Code'],
          minProgressPercent: 80,
        },
        director.id,
      );
      console.log('Issued certificate:', issued.certificateCode);
    }

    // 9. Hiring Partners, Opportunities & Application
    let partner1 = await prisma.hiringPartner.findFirst({ where: { academyId, companyName: 'Apex Precision Works' } });
    if (!partner1) {
      partner1 = await careerService.createPartner(
        academyId,
        {
          companyName: 'Apex Precision Works',
          industry: 'CNC Manufacturing & Aerospace',
          contactPerson: 'Vikram Nair',
          email: 'hiring@apexprecision.example',
          requiredSkills: ['CNC', 'CAD', 'Manufacturing'],
        },
        director.id,
      );
    }
    let partner2 = await prisma.hiringPartner.findFirst({ where: { academyId, companyName: 'MakerLab Robotics India' } });
    if (!partner2) {
      partner2 = await careerService.createPartner(
        academyId,
        {
          companyName: 'MakerLab Robotics India',
          industry: 'Robotics & 3D Prototyping',
          contactPerson: 'Neha Rao',
          email: 'careers@makerlab.example',
          requiredSkills: ['3D Printing', 'CAD', 'Python'],
        },
        director.id,
      );
    }

    let opp1 = await prisma.careerOpportunity.findFirst({ where: { academyId, title: 'CNC Operator Trainee' } });
    if (!opp1) {
      opp1 = await careerService.createOpportunity(
        academyId,
        {
          partnerId: partner1.id,
          title: 'CNC Operator Trainee',
          opportunityType: 'APPRENTICESHIP',
          location: 'Bengaluru, India',
          description: 'Paid apprenticeship working on 3-axis and 5-axis CNC mills with senior machinists.',
          requiredSkills: ['CNC', 'Manufacturing', 'CAD'],
          requiredCourseIds: [courses['SB-CNC-101'].id],
          stipendOrSalary: 'INR 18,000 / month',
        },
        director.id,
      );
    }
    let opp2 = await prisma.careerOpportunity.findFirst({ where: { academyId, title: 'CAD & 3D Printing Intern' } });
    if (!opp2) {
      opp2 = await careerService.createOpportunity(
        academyId,
        {
          partnerId: partner2.id,
          title: 'CAD & 3D Printing Intern',
          opportunityType: 'INTERNSHIP',
          location: 'Hyderabad / Hybrid',
          description: 'Prototype robotic enclosures using FDM & SLA additive manufacturing.',
          requiredSkills: ['3D Printing', 'CAD', 'Prototyping'],
          stipendOrSalary: 'INR 15,000 / month',
        },
        director.id,
      );
    }

    const existingApp = await prisma.careerApplication.findUnique({
      where: { uq_career_app_unique: { opportunityId: opp1.id, studentId: student1.id } },
    });
    if (!existingApp) {
      await careerService.apply(academyId, opp1.id, student1User.id, {
        resumeShared: true,
        resumeUrl: 'https://scholarb.demo/resumes/student1-cnc.pdf',
        coverNote: 'Completed ScholarB CNC Cutting & Manufacturing with 92% progress and verified certificate.',
      });
    }

    // 10. Announcements & Internal Message
    const annCount = await prisma.announcement.count({ where: { academyId } });
    if (annCount === 0) {
      await commHub.createAndMaybePublishAnnouncement(
        academyId,
        {
          title: 'Welcome to the ScholarB Wallet & Learning Marketplace',
          body: 'Sponsored educational credits are now live in your ScholarB Wallet! Browse CNC, 3D Printing, Music, Programming courses, books, and training kits directly inside the Marketplace.',
          priority: 'high',
          audienceType: 'ALL_USERS',
          requiresAck: true,
          publishNow: true,
        },
        director.id,
      );
    }

    const msgCount = await prisma.internalMessage.count({ where: { academyId } });
    if (msgCount === 0) {
      const recipients = [student1User.id, tutor1User.id];
      if (parent1User) recipients.push(parent1User.id);
      await commHub.composeOrSendMessage(academyId, director.id, 'ACADEMY_ADMIN', {
        recipientIds: recipients,
        subject: 'Your Future Skills Grant Allocation & CNC Course Access',
        body: 'Hello! Your INR 10,000 ScholarB educational grant has been posted to your closed-loop wallet through our double-entry operational ledger. The CNC Cutting & Manufacturing course enrollment is active and verified across Admin, Tutor, Student, and Parent portals.',
        priority: 'normal',
      });
    }

    // 11. Run Independent Reconciliation & assert BALANCED
    const rec: any = await reconciliationService.runReconciliation(academyId, director.id);
    console.log('Reconciliation Result:', rec.status, '| Checked:', rec.checkedRecords, '| Discrepancies:', rec.discrepancyCount);
    if (rec.status !== 'BALANCED') {
      console.error('Reconciliation discrepancies:', JSON.stringify(rec.discrepanciesJson, null, 2));
      throw new Error('Ledger reconciliation failed after seed!');
    }

    console.log('SUCCESS: ScholarB Wallet Ecosystem seeded and reconciled cleanly.');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
