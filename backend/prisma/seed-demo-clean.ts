import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { WalletService } from '../src/wallet/wallet.service';
import { SponsorsService } from '../src/sponsors/sponsors.service';
import { MarketplaceService } from '../src/marketplace/marketplace.service';
import { ReconciliationService } from '../src/ledger/reconciliation.service';
import { CertificationService } from '../src/certification/certification.service';
import { CareerService } from '../src/career/career.service';
import { CommunicationHubService } from '../src/communication/communication-hub.service';

/**
 * Clean 8-Student / 4-Instructor / 3-Admin ScholarB Academy Client Demonstration Seed.
 * Strictly isolated from production (refuses APP_MODE=production).
 * Unique per-user generated passwords written ONLY to gitignored .demo-credentials.local.json.
 */
function genPassword(): string {
  return `SB!${crypto.randomBytes(9).toString('base64url')}`;
}

async function main() {
  if (process.env.APP_MODE === 'production') {
    throw new Error('SECURITY BLOCK: Refusing to run demo seed when APP_MODE=production.');
  }
  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl.includes('demo') && !dbUrl.includes('local') && !dbUrl.includes('test')) {
    throw new Error('SECURITY BLOCK: DATABASE_URL must target an isolated local/demo/test database.');
  }

  console.log('Seeding clean ScholarB Academy 8-student demo environment...');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });

  const credentials: Array<{ portal: string; role: string; name: string; email: string; password: string }> = [];

  try {
    const prisma = app.get(PrismaService);
    const walletService = app.get(WalletService);
    const sponsorsService = app.get(SponsorsService);
    const marketplaceService = app.get(MarketplaceService);
    const reconciliationService = app.get(ReconciliationService);
    const certService = app.get(CertificationService);
    const careerService = app.get(CareerService);
    const commHub = app.get(CommunicationHubService);

    // Ensure Academy & Settings
    let academy = await prisma.academy.findFirst({ where: { subdomain: 'scholarb' } });
    if (!academy) {
      academy = await prisma.academy.create({
        data: {
          name: 'ScholarB Academy',
          subdomain: 'scholarb',
          status: 'active',
          settings: {
            create: {
              primaryColor: '#ff006e',
              secondaryColor: '#323f44',
              email: 'admissions@scholarb.example',
              currency: 'INR',
              timezone: 'Asia/Kolkata',
            },
          },
        },
      });
    }
    const academyId = academy.id;

    // Ensure Roles (3 active portal roles only: ACADEMY_ADMIN, TEACHER, STUDENT)
    const ensureRole = async (code: string, name: string) => {
      let r = await prisma.role.findFirst({ where: { academyId, code } });
      if (!r) r = await prisma.role.findFirst({ where: { academyId: null, code } });
      if (!r) {
        r = await prisma.role.create({ data: { academyId, code, name, isSystem: true } });
      }
      return r;
    };
    const adminRole = await ensureRole('ACADEMY_ADMIN', 'Administrator');
    const tutorRole = await ensureRole('TEACHER', 'Tutor / Instructor');
    const studentRole = await ensureRole('STUDENT', 'Student');

    let branch = await prisma.branch.findFirst({ where: { academyId } });
    if (!branch) {
      branch = await prisma.branch.create({
        data: {
          academyId,
          name: 'ScholarB Main Campus',
          code: 'SB-MAIN',
          address: '100 Learning Boulevard',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560001',
          contactNumber: '+91-8000000001',
          email: 'campus@scholarb.example',
          status: 'active',
        },
      });
    }

    const createUser = async (email: string, firstName: string, lastName: string, roleRec: any, portalLabel: string, roleLabel: string) => {
      let u = await prisma.user.findFirst({ where: { academyId, email } });
      if (!u) {
        const pwd = genPassword();
        const hash = await bcrypt.hash(pwd, 12);
        u = await prisma.user.create({
          data: {
            academyId,
            email,
            passwordHash: hash,
            firstName,
            lastName,
            status: 'active',
            isEmailVerified: true,
            timezone: 'Asia/Kolkata',
          },
        });
        await prisma.userRole.create({ data: { academyId, userId: u.id, roleId: roleRec.id } });
        credentials.push({ portal: portalLabel, role: roleLabel, name: `${firstName} ${lastName}`, email, password: pwd });
      }
      return u;
    };

    // 3 Internal Admin Accounts (same Admin portal, distinct people for Maker-Checker)
    const director = await createUser('director@scholarb.example', 'Abhilash', 'Panda', adminRole, 'Admin', 'Director');
    const financeMgr = await createUser('finance@scholarb.example', 'Raghav', 'Menon', adminRole, 'Admin', 'Finance Manager');
    const acadCoord = await createUser('coordinator@scholarb.example', 'Priya', 'Nair', adminRole, 'Admin', 'Academic Coordinator');

    // Product Categories
    const catDefs = [
      { code: 'CNC', name: 'CNC & Manufacturing', description: 'CNC cutting, machining & manufacturing' },
      { code: '3D_PRINTING', name: '3D Printing & CAD', description: 'CAD modelling & additive manufacturing' },
      { code: 'MUSIC', name: 'Music & Creative Arts', description: 'Guitar, theory & performing arts' },
      { code: 'PROGRAMMING', name: 'Programming & Robotics', description: 'Python, robotics & software engineering' },
      { code: 'CAREER', name: 'Career & Professional Skills', description: 'Communication & career readiness' },
      { code: 'BOOKS', name: 'Books & Workbooks', description: 'Guides & reference manuals' },
      { code: 'KITS', name: 'Training Kits', description: 'Hands-on hardware & prototyping kits' },
    ];
    const cats: Record<string, any> = {};
    for (const c of catDefs) {
      let existing = await prisma.productCategory.findFirst({ where: { academyId, code: c.code } });
      if (!existing) existing = await marketplaceService.createCategory(academyId, c);
      cats[c.code] = existing;
    }

    // 6 Courses
    const courseDefs = [
      { code: 'SB-CNC-101', name: 'CNC Cutting and Machine Operation', category: 'CNC', deliveryMode: 'HYBRID', priceMinor: 400000n, skillTags: ['CNC', 'Manufacturing', 'Machine Operation'], desc: 'Hands-on CNC milling, safety, tooling & G-code fundamentals.' },
      { code: 'SB-3DP-102', name: 'Introduction to 3D Printing', category: '3D_PRINTING', deliveryMode: 'HYBRID', priceMinor: 350000n, skillTags: ['3D Printing', 'Prototyping', 'Slicing'], desc: 'Additive manufacturing, slicer setup & industrial print QA.' },
      { code: 'SB-MUS-103', name: 'Guitar and Music Fundamentals', category: 'MUSIC', deliveryMode: 'ONLINE', priceMinor: 300000n, skillTags: ['Guitar', 'Music Theory', 'Rhythm'], desc: 'Foundational chords, rhythm, reading & acoustic performance.' },
      { code: 'SB-CAD-104', name: 'CAD Modelling and Digital Fabrication', category: '3D_PRINTING', deliveryMode: 'HYBRID', priceMinor: 450000n, skillTags: ['CAD', 'Digital Fabrication', '3D Modelling'], desc: 'Parametric CAD design prepared for laser, CNC & 3D printing.' },
      { code: 'SB-PRG-105', name: 'Python Programming and Robotics', category: 'PROGRAMMING', deliveryMode: 'ONLINE', priceMinor: 500000n, skillTags: ['Python', 'Robotics', 'Electronics'], desc: 'Python programming, sensor logic & microcontroller automation.' },
      { code: 'SB-CAR-106', name: 'Communication and Career Readiness', category: 'CAREER', deliveryMode: 'ONLINE', priceMinor: 200000n, skillTags: ['Communication', 'Interview Prep', 'Portfolio'], desc: 'Workplace communication, resumes, interviews & career planning.' },
    ];
    const courses: Record<string, any> = {};
    for (const cd of courseDefs) {
      let row = await prisma.course.findFirst({ where: { academyId, code: cd.code } });
      if (!row) {
        row = await prisma.course.create({
          data: {
            academyId,
            branchId: branch.id,
            code: cd.code,
            name: cd.name,
            description: cd.desc,
            category: cd.category,
            deliveryMode: cd.deliveryMode,
            priceMinor: cd.priceMinor,
            currency: 'INR',
            capacity: 50,
            skillTags: cd.skillTags,
            duration: '8 weeks',
            status: 'active',
          },
        });
      }
      courses[cd.code] = row;
    }

    const batchSpecs: Record<string, { name: string; code: string; capacity: number }> = {
      'SB-CNC-101': { name: 'Cohort 2026-A', code: 'COH-2026-A', capacity: 50 },
      'SB-3DP-102': { name: '3D Printing Cohort 2026-A', code: 'BAT-3DP-2026A', capacity: 30 },
      'SB-MUS-103': { name: 'Guitar & Music Cohort 2026-A', code: 'BAT-MUS-2026A', capacity: 25 },
      'SB-CAD-104': { name: 'CAD Modelling Cohort 2026-A', code: 'BAT-CAD-2026A', capacity: 30 },
      'SB-PRG-105': { name: 'Python & Robotics Cohort 2026-A', code: 'BAT-PRG-2026A', capacity: 30 },
      'SB-CAR-106': { name: 'Career Readiness Cohort 2026-A', code: 'BAT-CAR-2026A', capacity: 40 },
    };
    const batchesByCourse: Record<string, any> = {};
    for (const [code, spec] of Object.entries(batchSpecs)) {
      const course = courses[code];
      if (!course) continue;
      let batch = await prisma.batch.findFirst({ where: { academyId, courseId: course.id, deletedAt: null } });
      if (!batch) {
        batch = await prisma.batch.create({
          data: {
            academyId,
            branchId: branch.id,
            courseId: course.id,
            name: spec.name,
            code: spec.code,
            startDate: new Date(),
            endDate: new Date(Date.now() + 180 * 86400_000),
            capacity: spec.capacity,
            status: 'active',
          },
        });
      }
      batchesByCourse[code] = batch;
    }
    const defaultBatch = batchesByCourse['SB-CNC-101'] || Object.values(batchesByCourse)[0];

    // 4 Fictional Instructors
    const tutorDefs = [
      { email: 'suresh.cnc@scholarb.example', first: 'Suresh', last: 'Verma', spec: 'Manufacturing & CNC', courseCode: 'SB-CNC-101', emp: 'EMP-SB-001' },
      { email: 'nisha.music@scholarb.example', first: 'Nisha', last: 'Kulkarni', spec: 'Music & Guitar', courseCode: 'SB-MUS-103', emp: 'EMP-SB-002' },
      { email: 'dev.cad@scholarb.example', first: 'Dev', last: 'Sharma', spec: 'CAD & 3D Printing', courseCode: 'SB-3DP-102', emp: 'EMP-SB-003' },
      { email: 'anita.tech@scholarb.example', first: 'Anita', last: 'Desai', spec: 'Programming & Robotics', courseCode: 'SB-PRG-105', emp: 'EMP-SB-004' },
    ];
    const tutors: Record<string, any> = {};
    for (const td of tutorDefs) {
      const u = await createUser(td.email, td.first, td.last, tutorRole, 'Tutor', td.spec);
      let t = await prisma.teacher.findFirst({ where: { academyId, userId: u.id } });
      if (!t) {
        t = await prisma.teacher.create({
          data: {
            academyId,
            branchId: branch.id,
            userId: u.id,
            employeeNumber: td.emp,
            designation: td.spec,
            status: 'active',
            joiningDate: new Date(),
          },
        });
      }
      tutors[td.courseCode] = { teacher: t, user: u };

      // Link course subject -> instructor so enrolled students appear automatically
      let sub = await prisma.subject.findFirst({ where: { academyId, courseId: courses[td.courseCode].id } });
      if (!sub) {
        sub = await prisma.subject.create({
          data: {
            academyId,
            courseId: courses[td.courseCode].id,
            code: `${td.courseCode}-MOD1`,
            name: `${courses[td.courseCode].name} — Core`,
          },
        });
      }
      const ts = await prisma.teacherSubject.findFirst({
        where: { academyId, teacherId: t.id, subjectId: sub.id },
      });
      if (!ts) {
        await prisma.teacherSubject.create({
          data: {
            academyId,
            branchId: branch.id,
            courseId: courses[td.courseCode].id,
            batchId: defaultBatch.id,
            teacherId: t.id,
            subjectId: sub.id,
          },
        });
      }
    }

    // 8 Fictional Students (with automatic closed-loop INR wallets)
    const studentDefs = [
      { key: 'aarav', first: 'Aarav', last: 'Patel', email: 'aarav@student.scholarb.example', adm: 'SB-2026-001', focus: 'SB-CNC-101', guardian: 'Rajesh Patel' },
      { key: 'ananya', first: 'Ananya', last: 'Iyer', email: 'ananya@student.scholarb.example', adm: 'SB-2026-002', focus: 'SB-MUS-103', guardian: 'Lakshmi Iyer' },
      { key: 'rohan', first: 'Rohan', last: 'Kapoor', email: 'rohan@student.scholarb.example', adm: 'SB-2026-003', focus: 'SB-3DP-102', guardian: 'Vikram Kapoor' },
      { key: 'meera', first: 'Meera', last: 'Menon', email: 'meera@student.scholarb.example', adm: 'SB-2026-004', focus: 'SB-PRG-105', guardian: 'Sunita Menon' },
      { key: 'vihaan', first: 'Vihaan', last: 'Reddy', email: 'vihaan@student.scholarb.example', adm: 'SB-2026-005', focus: 'SB-CNC-101', guardian: 'Srinivas Reddy' },
      { key: 'diya', first: 'Diya', last: 'Joshi', email: 'diya@student.scholarb.example', adm: 'SB-2026-006', focus: 'SB-MUS-103', guardian: 'Neha Joshi' },
      { key: 'arjun', first: 'Arjun', last: 'Nair', email: 'arjun@student.scholarb.example', adm: 'SB-2026-007', focus: 'SB-CAD-104', guardian: 'Kiran Nair' },
      { key: 'kavya', first: 'Kavya', last: 'Singh', email: 'kavya@student.scholarb.example', adm: 'SB-2026-008', focus: 'SB-CAR-106', guardian: 'Manoj Singh' },
    ];
    const students: Record<string, any> = {};
    for (const sd of studentDefs) {
      const u = await createUser(sd.email, sd.first, sd.last, studentRole, 'Student', sd.first);
      let s = await prisma.student.findFirst({ where: { academyId, userId: u.id } });
      if (!s) {
        s = await prisma.student.create({
          data: {
            academyId,
            branchId: branch.id,
            userId: u.id,
            courseId: courses[sd.focus].id,
            batchId: defaultBatch.id,
            admissionNumber: sd.adm,
            dateOfBirth: new Date('2008-05-15'),
            parentName: sd.guardian,
            parentPhone: '+91-9000000000',
            parentEmail: `guardian.${sd.key}@scholarb.example`,
            grade: 'Vocational / Senior Secondary',
            timezone: 'Asia/Kolkata',
            studentStatus: 'active',
          },
        });
      }
      await walletService.ensureWalletForStudent(academyId, s.id, 'INR', director.id);
      students[sd.key] = { student: s, user: u };
    }

    // 3 Fictional Sponsors & 3 Programs (Total verified synthetic funding = Rs 1,20,000)
    const mkSponsorAndProgram = async (
      spName: string, spCode: string, spType: string,
      prName: string, prCode: string, amountMinor: number,
      allowedCategories: string[], bankRef: string,
    ) => {
      let sp = await prisma.sponsor.findFirst({ where: { academyId, code: spCode } });
      if (!sp) {
        sp = await sponsorsService.createSponsor(academyId, { name: spName, code: spCode, sponsorType: spType, contactPerson: 'CSR Desk', email: `${spCode.toLowerCase()}@scholarb.example` }, director.id) as any;
      }
      let pr = await prisma.sponsorshipProgram.findFirst({ where: { academyId, code: prCode } });
      if (!pr) {
        pr = await sponsorsService.createProgram(academyId, {
          sponsorId: sp!.id,
          name: prName,
          code: prCode,
          currency: 'INR',
          committedAmountMinor: amountMinor,
          allowedCategories,
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 365 * 86400_000).toISOString(),
          makerCheckerRequired: true,
        }, director.id) as any;
      }
      let rec = await prisma.sponsorFundReceipt.findFirst({ where: { academyId, bankReference: bankRef } });
      if (!rec) {
        rec = await sponsorsService.recordFundReceipt(academyId, pr!.id, {
          amountMinor,
          paymentMethod: 'NEFT',
          bankReference: bankRef,
          remarks: 'Synthetic isolated demo receipt (not real money).',
        }, financeMgr.id) as any;
      }
      if (rec!.status === 'PENDING_VERIFICATION') {
        await sponsorsService.verifyFundReceipt(academyId, rec!.id, director.id);
      }
      return pr!;
    };

    const mfgProg = await mkSponsorAndProgram(
      'Bharat Precision Industries CSR', 'MFG_IND', 'corporate',
      'Manufacturing Skills Program', 'PRG-MFG-50K', 5000000, // Rs 50,000
      ['CNC', '3D_PRINTING', 'CAD', 'KITS'], 'DEMO-NEFT-MFG-50K',
    );
    const musProg = await mkSponsorAndProgram(
      'Swar Music Foundation', 'SWAR_MUS', 'foundation',
      'Music and Creative Skills Program', 'PRG-MUS-30K', 3000000, // Rs 30,000
      ['MUSIC', 'BOOKS'], 'DEMO-NEFT-MUS-30K',
    );
    const genProg = await mkSponsorAndProgram(
      'BrightPath Education Trust', 'BRIGHT_GEN', 'ngo',
      'General Education Program', 'PRG-GEN-40K', 4000000, // Rs 40,000
      [], 'DEMO-NEFT-GEN-40K',
    );

    // Exact allocations = Rs 65,000 (Rs 55,000 remains unallocated!)
    const allocPlan = [
      { s: 'aarav', prog: mfgProg.id, amt: 1000000, key: 'DEMO-ALLOC-AARAV-10K' },
      { s: 'ananya', prog: musProg.id, amt: 800000, key: 'DEMO-ALLOC-ANANYA-8K' },
      { s: 'rohan', prog: mfgProg.id, amt: 1200000, key: 'DEMO-ALLOC-ROHAN-12K' },
      { s: 'meera', prog: genProg.id, amt: 1000000, key: 'DEMO-ALLOC-MEERA-10K' },
      { s: 'vihaan', prog: mfgProg.id, amt: 700000, key: 'DEMO-ALLOC-VIHAAN-7K' },
      { s: 'diya', prog: musProg.id, amt: 800000, key: 'DEMO-ALLOC-DIYA-8K' },
      { s: 'arjun', prog: genProg.id, amt: 1000000, key: 'DEMO-ALLOC-ARJUN-10K' },
      // Kavya intentionally Rs 0
    ];
    for (const a of allocPlan) {
      await sponsorsService.allocateToStudent(academyId, a.prog, {
        studentId: students[a.s].student.id,
        amountMinor: a.amt,
        idempotencyKey: a.key,
      }, director.id);
    }

    // 10 Marketplace Products (all 6 courses + 4 books/kits)
    const prodDefs = [
      { sku: 'PRD-CNC', name: 'CNC Cutting Course', type: 'COURSE', cat: cats.CNC.id, courseId: courses['SB-CNC-101'].id, price: 400000, inv: false, stock: 0 },
      { sku: 'PRD-3DP', name: '3D Printing Course', type: 'COURSE', cat: cats['3D_PRINTING'].id, courseId: courses['SB-3DP-102'].id, price: 350000, inv: false, stock: 0 },
      { sku: 'PRD-MUS', name: 'Guitar Fundamentals Course', type: 'COURSE', cat: cats.MUSIC.id, courseId: courses['SB-MUS-103'].id, price: 300000, inv: false, stock: 0 },
      { sku: 'PRD-CAD', name: 'CAD Modelling and Digital Fabrication', type: 'COURSE', cat: cats['3D_PRINTING'].id, courseId: courses['SB-CAD-104'].id, price: 450000, inv: false, stock: 0 },
      { sku: 'PRD-PRG', name: 'Python and Robotics Course', type: 'COURSE', cat: cats.PROGRAMMING.id, courseId: courses['SB-PRG-105'].id, price: 500000, inv: false, stock: 0 },
      { sku: 'PRD-CAR', name: 'Communication and Career Readiness', type: 'COURSE', cat: cats.CAREER.id, courseId: courses['SB-CAR-106'].id, price: 200000, inv: false, stock: 0 },
      { sku: 'PRD-CAD-BOOK', name: 'CAD Learning Guide', type: 'DIGITAL_PRODUCT', cat: cats.BOOKS.id, price: 50000, inv: false, stock: 0 },
      { sku: 'PRD-ROB-KIT', name: 'Educational Robotics Kit', type: 'PHYSICAL_PRODUCT', cat: cats.KITS.id, price: 250000, inv: true, stock: 15 },
      { sku: 'PRD-3DP-KIT', name: '3D Printing Training Material Kit', type: 'PHYSICAL_PRODUCT', cat: cats.KITS.id, price: 150000, inv: true, stock: 20 },
      { sku: 'PRD-MUS-BOOK', name: 'Music Theory Workbook', type: 'PHYSICAL_PRODUCT', cat: cats.BOOKS.id, price: 60000, inv: true, stock: 30 },
    ];
    const prods: Record<string, any> = {};
    for (const pd of prodDefs) {
      let row = await prisma.product.findFirst({ where: { academyId, sku: pd.sku } });
      if (!row) {
        row = await marketplaceService.createProduct(academyId, {
          sku: pd.sku,
          name: pd.name,
          productType: pd.type,
          categoryId: pd.cat,
          courseId: pd.courseId,
          priceMinor: pd.price,
          trackInventory: pd.inv,
          stockQuantity: pd.stock,
        }, director.id);
      }
      prods[pd.sku] = row;
    }

    // Genuine sample transactions: Aarav buys CNC Course (Rs 4,000), Rohan reserves 3D Printing Kit (Rs 1,500)
    await marketplaceService.checkout(academyId, students.aarav.user.id, { items: [{ productId: prods['PRD-CNC'].id, quantity: 1 }], paymentMethod: 'WALLET' }, 'DEMO-CHECKOUT-AARAV-CNC');
    await marketplaceService.checkout(academyId, students.rohan.user.id, { items: [{ productId: prods['PRD-3DP-KIT'].id, quantity: 1 }], paymentMethod: 'WALLET' }, 'DEMO-CHECKOUT-ROHAN-KIT');

    // Update Aarav progress to 90% and issue eligible certificate
    await prisma.courseEnrollment.updateMany({
      where: { academyId, studentId: students.aarav.student.id, courseId: courses['SB-CNC-101'].id },
      data: { progressPercent: 90, status: 'COMPLETED', completedAt: new Date() },
    });
    const existingCert = await prisma.certificate.findUnique({
      where: { uq_certificate_student_course: { studentId: students.aarav.student.id, courseId: courses['SB-CNC-101'].id } },
    });
    if (!existingCert) {
      await certService.issueCertificate(academyId, {
        studentId: students.aarav.student.id,
        courseId: courses['SB-CNC-101'].id,
        minProgressPercent: 80,
      }, director.id);
    }

    // 3 Fictional Hiring Partners & 4 Opportunities
    const partnerDefs = [
      { name: 'PrecisionWorks Manufacturing', ind: 'Aerospace & CNC', skills: ['CNC', 'Manufacturing'] },
      { name: 'ProtoForm Labs', ind: 'Additive Manufacturing', skills: ['3D Printing', 'CAD'] },
      { name: 'RoboNext Systems', ind: 'Robotics & Software', skills: ['Python', 'Robotics'] },
    ];
    const partners: any[] = [];
    for (const pd of partnerDefs) {
      let p = await prisma.hiringPartner.findFirst({ where: { academyId, companyName: pd.name } });
      if (!p) p = await careerService.createPartner(academyId, { companyName: pd.name, industry: pd.ind, requiredSkills: pd.skills }, director.id);
      partners.push(p);
    }
    const oppDefs = [
      { partner: partners[0], title: 'Manufacturing Apprentice', type: 'APPRENTICESHIP', skills: ['CNC', 'Manufacturing'], stipend: 'INR 16,000 / mo' },
      { partner: partners[1], title: 'CAD Design Intern', type: 'INTERNSHIP', skills: ['CAD', '3D Printing'], stipend: 'INR 14,000 / mo' },
      { partner: partners[1], title: 'Digital Fabrication Trainee', type: 'APPRENTICESHIP', skills: ['3D Printing', 'Digital Fabrication'], stipend: 'INR 15,000 / mo' },
      { partner: partners[2], title: 'Junior Programming Intern', type: 'INTERNSHIP', skills: ['Python', 'Robotics'], stipend: 'INR 18,000 / mo' },
    ];
    for (const od of oppDefs) {
      const existing = await prisma.careerOpportunity.findFirst({ where: { academyId, title: od.title } });
      if (!existing) {
        await careerService.createOpportunity(academyId, {
          partnerId: od.partner.id,
          title: od.title,
          opportunityType: od.type,
          requiredSkills: od.skills,
          stipendOrSalary: od.stipend,
        }, director.id);
      }
    }

    // Announcements & Internal Message
    if ((await prisma.announcement.count({ where: { academyId } })) === 0) {
      await commHub.createAndMaybePublishAnnouncement(academyId, {
        title: 'Upcoming 3D Printing Workshop & Scholarship Credits Live',
        body: 'Welcome to the clean ScholarB Academy 3-portal platform! Check My Wallet for your sponsored credits and Marketplace to enroll in CNC, 3D Printing, Music & Robotics courses.',
        audienceType: 'ALL_USERS',
        requiresAck: true,
        publishNow: true,
      }, director.id);
    }
    if ((await prisma.internalMessage.count({ where: { academyId } })) === 0) {
      await commHub.composeOrSendMessage(academyId, director.id, 'ACADEMY_ADMIN', {
        recipientIds: [students.aarav.user.id, tutors['SB-CNC-101'].user.id],
        subject: 'CNC Course Enrollment & Manufacturing Grant Confirmation',
        body: 'Your ₹10,000 Manufacturing Skills grant was posted via double-entry ledger, and Aarav is enrolled in CNC Cutting and Machine Operation.',
      });
    }

    // Reconcile & assert BALANCED
    const rec: any = await reconciliationService.runReconciliation(academyId, director.id);
    console.log(`Reconciliation: ${rec.status} | checked=${rec.checkedRecords} | discrepancies=${rec.discrepancyCount}`);
    if (rec.status !== 'BALANCED') {
      throw new Error(`Demo DB reconciliation failed: ${JSON.stringify(rec.discrepanciesJson)}`);
    }

    if (credentials.length > 0) {
      const credsPath = path.join(__dirname, '..', '.demo-credentials.local.json');
      fs.writeFileSync(credsPath, JSON.stringify({ note: 'LOCAL DEMO ONLY - DO NOT COMMIT', generatedAt: new Date().toISOString(), accounts: credentials }, null, 2), { mode: 0o600 });
      console.log(`Saved ${credentials.length} unique demo credentials to backend/.demo-credentials.local.json (gitignored, mode 0600).`);
    }

    console.log('SUCCESS: Clean 8-student / 4-instructor / 3-admin demo database initialized cleanly.');
  } finally {
    await app.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
