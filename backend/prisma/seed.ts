import 'dotenv/config';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const isRemote =
  dbUrl?.includes('supabase') || dbUrl?.includes('aws') || dbUrl?.includes('pooler');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: isRemote
    ? {
        rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
        ...(process.env.DB_SSL_CA ? { ca: process.env.DB_SSL_CA } : {}),
      }
    : undefined,
});

const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const TIMEZONES = ['Asia/Kolkata', 'America/New_York', 'Europe/London', 'Asia/Dubai', 'America/Chicago'];
const GRADES = ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
const CURRICULA = ['AP', 'IB', 'IGCSE', 'General'];
const VERIFIED_SUBJECTS = [
  { code: 'MATH', name: 'Mathematics' },
  { code: 'PHYS', name: 'Physics & Chemistry' },
  { code: 'BIOL', name: 'Biology & Life Sciences' },
  { code: 'COMP', name: 'Coding & Tech (Python/Web)' },
  { code: 'ENGL', name: 'English & Writing' },
  { code: 'HIST', name: 'Social Studies & History' },
  { code: 'TEST', name: 'Test Prep (SAT/ACT)' },
  { code: 'HELP', name: 'Homework Help' },
  { code: 'ALG', name: 'Calculus & Algebra' },
  { code: 'CHEM', name: 'AP Chemistry' },
  { code: 'SCI', name: 'Middle School Science' },
  { code: 'GEOM', name: 'Geometry & Trig' },
];

async function main() {
  console.log('Seeding ScholarB Academy synthetic demonstration environment...');

  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
  const demoPassword =
    process.env.SEED_DEMO_PASSWORD || crypto.randomBytes(12).toString('base64url');

  const [adminHash, demoHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(demoPassword, 12),
  ]);

  // 1. Institution
  const academy = await prisma.academy.upsert({
    where: { subdomain: 'scholarb' },
    update: { name: 'ScholarB Academy (Demo)', domain: 'scholarb.com', status: 'active' },
    create: {
      name: 'ScholarB Academy (Demo)',
      subdomain: 'scholarb',
      domain: 'scholarb.com',
      status: 'active',
    },
  });

  await prisma.academySetting.upsert({
    where: { academyId: academy.id },
    update: {
      primaryColor: '#ff006e',
      secondaryColor: '#323f44',
      timezone: 'UTC',
      currency: 'USD',
      appMode: 'demo',
      supportedCurrencies: ['USD', 'INR', 'GBP'],
    },
    create: {
      academyId: academy.id,
      primaryColor: '#ff006e',
      secondaryColor: '#323f44',
      email: 'support@scholarb.com',
      timezone: 'UTC',
      currency: 'USD',
      appMode: 'demo',
      supportedCurrencies: ['USD', 'INR', 'GBP'],
      seoSettings: { meta_title: 'ScholarB Academy — Online Tutoring Platform' },
    },
  });

  // 2. Core 4 Portal Roles (no active SUPER_ADMIN) + Internal Admin Permission Groups
  const ensureRole = async (code: string, name: string, description: string, isSystem = false) => {
    const existing = await prisma.role.findFirst({ where: { academyId: academy.id, code } });
    if (existing) return existing;
    return prisma.role.create({
      data: { academyId: academy.id, code, name, description, isSystem },
    });
  };

  const adminRole = await ensureRole('ACADEMY_ADMIN', 'Director / Administrator', 'Full ScholarB institution authority', true);
  const tutorRole = await ensureRole('TEACHER', 'Tutor', 'Tutor portal access', true);
  const studentRole = await ensureRole('STUDENT', 'Student', 'Student portal access', true);
  const parentRole = await ensureRole('PARENT', 'Parent / Guardian', 'Parent portal access', true);

  // Internal Admin Permission Groups (inside single Admin portal)
  for (const [code, label] of [
    ['ADMIN_ADMISSIONS', 'Admissions & Sales Team'],
    ['ADMIN_ACADEMIC', 'Academic Coordinator'],
    ['ADMIN_OPERATIONS', 'Operations Manager'],
    ['ADMIN_FINANCE', 'Finance & Accounts'],
    ['ADMIN_SUPPORT', 'Customer Support'],
    ['ADMIN_HR', 'Human Resources'],
  ]) {
    await ensureRole(code, label, `Internal ScholarB Admin permission group: ${label}`, false);
  }

  // 3. Default Virtual Branch, Course & Batch (keeps existing FK constraints clean)
  const branch =
    (await prisma.branch.findFirst({ where: { academyId: academy.id, code: 'ONLINE-HQ' } })) ||
    (await prisma.branch.create({
      data: {
        academyId: academy.id,
        name: 'ScholarB Online',
        code: 'ONLINE-HQ',
        email: 'support@scholarb.com',
        address: 'Online Virtual Campus',
        city: 'Online',
        state: 'Global',
        pincode: '000000',
        contactNumber: '+1-000-000-0000',
        status: 'active',
      },
    }));

  const course =
    (await prisma.course.findFirst({ where: { branchId: branch.id, code: 'G6-12' } })) ||
    (await prisma.course.create({
      data: {
        academyId: academy.id,
        branchId: branch.id,
        name: 'Grades 6–12 Personalized Tutoring',
        code: 'G6-12',
        description: '1-on-1 live online tutoring across core subjects and exam prep.',
      },
    }));

  const batch =
    (await prisma.batch.findFirst({ where: { branchId: branch.id, name: '1-on-1 Tutoring Cohort' } })) ||
    (await prisma.batch.create({
      data: {
        academyId: academy.id,
        branchId: branch.id,
        courseId: course.id,
        name: '1-on-1 Tutoring Cohort',
        code: 'SB-1ON1',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2027-12-31'),
        capacity: 2000,
      },
    }));

  // 4. Verified Subject Catalogue
  const subjects: any[] = [];
  for (const s of VERIFIED_SUBJECTS) {
    const row =
      (await prisma.subject.findFirst({ where: { courseId: course.id, code: s.code } })) ||
      (await prisma.subject.create({
        data: { academyId: academy.id, courseId: course.id, code: s.code, name: s.name },
      }));
    subjects.push(row);
  }

  // 5. Primary Admin Account (with UserRole properly assigned!)
  const adminUser = await prisma.user.upsert({
    where: { uq_users_academy_email: { academyId: academy.id, email: 'director@scholarb.demo' } },
    update: { passwordHash: adminHash, status: 'active' },
    create: {
      academyId: academy.id,
      email: 'director@scholarb.demo',
      passwordHash: adminHash,
      firstName: 'ScholarB',
      lastName: 'Director',
      timezone: 'Asia/Kolkata',
      status: 'active',
      isEmailVerified: true,
      isDefaultPassword: false,
    },
  });
  await prisma.userRole.upsert({
    where: { uq_user_roles_mapping: { userId: adminUser.id, roleId: adminRole.id } } as any,
    update: { deletedAt: null },
    create: { academyId: academy.id, userId: adminUser.id, roleId: adminRole.id },
  }).catch(async () => {
    const ex = await prisma.userRole.findFirst({ where: { userId: adminUser.id, roleId: adminRole.id } });
    if (!ex) await prisma.userRole.create({ data: { academyId: academy.id, userId: adminUser.id, roleId: adminRole.id } });
  });

  // 6. Seed 30 Fictional Tutors (tutor1@scholarb.demo .. tutor30@scholarb.demo)
  const tutors: any[] = [];
  for (let i = 1; i <= 30; i++) {
    const email = `tutor${i}@scholarb.demo`;
    const tz = TIMEZONES[i % TIMEZONES.length];
    const user = await prisma.user.upsert({
      where: { uq_users_academy_email: { academyId: academy.id, email } },
      update: {},
      create: {
        academyId: academy.id,
        email,
        passwordHash: demoHash,
        firstName: `Tutor`,
        lastName: `Demo ${i}`,
        timezone: tz,
        status: 'active',
        isEmailVerified: true,
        isDefaultPassword: false,
      },
    });
    const exRole = await prisma.userRole.findFirst({ where: { userId: user.id, roleId: tutorRole.id } });
    if (!exRole) await prisma.userRole.create({ data: { academyId: academy.id, userId: user.id, roleId: tutorRole.id } });

    const teacher =
      (await prisma.teacher.findFirst({ where: { academyId: academy.id, employeeNumber: `SB-TUT-${String(i).padStart(3, '0')}` } })) ||
      (await prisma.teacher.create({
        data: {
          academyId: academy.id,
          branchId: branch.id,
          userId: user.id,
          employeeNumber: `SB-TUT-${String(i).padStart(3, '0')}`,
          designation: '1-on-1 Subject Specialist',
          timezone: tz,
          verificationStatus: i <= 25 ? 'verified' : 'in_review',
          onboardingStatus: 'active',
        },
      }));
    await prisma.tutorProfile.upsert({
      where: { teacherId: teacher.id },
      update: {},
      create: {
        academyId: academy.id,
        teacherId: teacher.id,
        bio: `Fictional demonstration tutor specializing in ${subjects[i % subjects.length].name}.`,
        experienceYears: 3 + (i % 8),
        languages: ['English'],
        curricula: [CURRICULA[i % CURRICULA.length]],
        gradeLevels: [GRADES[i % GRADES.length], GRADES[(i + 1) % GRADES.length]],
        timezone: tz,
        backgroundVerified: i <= 25,
        assessmentPassed: i <= 25,
        mockDemoPassed: i <= 25,
      },
    });
    const subj = subjects[i % subjects.length];
    await prisma.tutorExpertise.upsert({
      where: {
        uq_tutor_expertise: { teacherId: teacher.id, subjectId: subj.id, gradeLevel: 'all', curriculum: 'general' },
      },
      update: {},
      create: { academyId: academy.id, teacherId: teacher.id, subjectId: subj.id, gradeLevel: 'all', curriculum: 'general' },
    });
    const existingRate = await prisma.tutorRate.findFirst({ where: { academyId: academy.id, teacherId: teacher.id } });
    if (!existingRate) {
      await prisma.tutorRate.create({
        data: {
          academyId: academy.id,
          teacherId: teacher.id,
          subjectId: subj.id,
          sessionType: 'regular',
          rateModel: 'hourly',
          rateMinor: BigInt(1500 + (i % 5) * 300), // Synthetic demo rates only
          currency: 'USD',
          effectiveFrom: new Date('2026-01-01'),
        },
      });
    }
    tutors.push(teacher);
  }

  // 7. Seed Hourly Tutoring Packages (Synthetic placeholder pricing — NOT real ScholarB prices)
  const pkgTemplates = [
    { code: 'DEMO-10H', name: '10-Hour Starter Package (Demo)', mins: 600, usd: 25000n, inr: 2000000n },
    { code: 'DEMO-20H', name: '20-Hour Growth Package (Demo)', mins: 1200, usd: 46000n, inr: 3600000n },
    { code: 'DEMO-MONTHLY', name: 'Monthly 8-Session Plan (Demo)', mins: 480, usd: 19900n, inr: 1590000n },
  ];
  const packages: any[] = [];
  for (const pt of pkgTemplates) {
    const pkg =
      (await prisma.tutoringPackage.findFirst({ where: { academyId: academy.id, code: pt.code } })) ||
      (await prisma.tutoringPackage.create({
        data: {
          academyId: academy.id,
          code: pt.code,
          name: pt.name,
          includedMinutes: pt.mins,
          validityDays: 90,
          prices: {
            create: [
              { currency: 'USD', amountMinor: pt.usd, isDefault: true },
              { currency: 'INR', amountMinor: pt.inr, isDefault: false },
            ],
          },
        },
      }));
    packages.push(pkg);
  }

  // 8. Seed 150 Fictional Students + Linked Parents
  const students: any[] = [];
  for (let i = 1; i <= 150; i++) {
    const sEmail = `student${i}@scholarb.demo`;
    const tz = TIMEZONES[i % TIMEZONES.length];
    const pEmail = `parent${Math.ceil(i / 1.25)}@scholarb.demo`;

    const sUser = await prisma.user.upsert({
      where: { uq_users_academy_email: { academyId: academy.id, email: sEmail } },
      update: {},
      create: {
        academyId: academy.id,
        email: sEmail,
        passwordHash: demoHash,
        firstName: 'Student',
        lastName: `Demo ${i}`,
        timezone: tz,
        status: 'active',
        isEmailVerified: true,
        isDefaultPassword: false,
      },
    });
    const exSRole = await prisma.userRole.findFirst({ where: { userId: sUser.id, roleId: studentRole.id } });
    if (!exSRole) await prisma.userRole.create({ data: { academyId: academy.id, userId: sUser.id, roleId: studentRole.id } });

    const student =
      (await prisma.student.findFirst({ where: { academyId: academy.id, admissionNumber: `SB-2026-${String(i).padStart(4, '0')}` } })) ||
      (await prisma.student.create({
        data: {
          academyId: academy.id,
          branchId: branch.id,
          userId: sUser.id,
          courseId: course.id,
          batchId: batch.id,
          admissionNumber: `SB-2026-${String(i).padStart(4, '0')}`,
          dateOfBirth: new Date(2010 + (i % 5), i % 12, 1 + (i % 27)),
          parentName: `Parent Demo ${Math.ceil(i / 1.25)}`,
          parentPhone: `+1-555-010-${String(i).padStart(4, '0')}`,
          parentEmail: pEmail,
          grade: GRADES[i % GRADES.length],
          curriculum: CURRICULA[i % CURRICULA.length],
          timezone: tz,
          minorConsentStatus: 'granted_demo',
          studentStatus: 'active',
        },
      }));

    // Link Parent (supports siblings sharing one parent profile)
    const pUser = await prisma.user.upsert({
      where: { uq_users_academy_email: { academyId: academy.id, email: pEmail } },
      update: {},
      create: {
        academyId: academy.id,
        email: pEmail,
        passwordHash: demoHash,
        firstName: 'Parent',
        lastName: `Demo ${Math.ceil(i / 1.25)}`,
        timezone: tz,
        status: 'active',
        isEmailVerified: true,
        isDefaultPassword: false,
      },
    });
    const exPRole = await prisma.userRole.findFirst({ where: { userId: pUser.id, roleId: parentRole.id } });
    if (!exPRole) await prisma.userRole.create({ data: { academyId: academy.id, userId: pUser.id, roleId: parentRole.id } });

    const parent =
      (await prisma.parentProfile.findFirst({ where: { academyId: academy.id, email: pEmail } })) ||
      (await prisma.parentProfile.create({
        data: {
          academyId: academy.id,
          userId: pUser.id,
          fullName: `Parent Demo ${Math.ceil(i / 1.25)}`,
          email: pEmail,
          timezone: tz,
        },
      }));

    await prisma.parentStudentLink.upsert({
      where: { uq_parent_student_link: { parentProfileId: parent.id, studentId: student.id } },
      update: {},
      create: {
        academyId: academy.id,
        parentProfileId: parent.id,
        studentId: student.id,
        isPrimary: true,
        isVerified: true,
        verifiedAt: new Date(),
        status: 'active',
      },
    });

    students.push(student);
  }

  // 9. Sample Lead Sources, Automation Rules & Support Tickets
  for (const [code, name] of [['website', 'ScholarB Website'], ['referral', 'Parent Referral'], ['social', 'Social Campaign']]) {
    await prisma.leadSource.upsert({
      where: { uq_lead_sources_academy_code: { academyId: academy.id, code } },
      update: {},
      create: { academyId: academy.id, code, name },
    });
  }

  for (const [name, category, triggerType] of [
    ['Low Tutoring Credit Renewal Alert', 'packages', 'low_credit_packages'],
    ['Overdue Lead Follow-Up Reminder', 'admissions', 'overdue_follow_ups'],
    ['Overdue Invoice Payment Reminder', 'finance', 'overdue_invoices'],
  ]) {
    const ex = await prisma.automationRule.findFirst({ where: { academyId: academy.id, name } });
    if (!ex) {
      await prisma.automationRule.create({
        data: { academyId: academy.id, name, category, triggerType, actionType: 'create_task', isEnabled: true },
      });
    }
  }

  console.log('====================================================');
  console.log('ScholarB Academy Demo Seed Complete (SYNTHETIC DATA)');
  console.log('Institution subdomain: scholarb');
  console.log(`Students: ${students.length} | Tutors: ${tutors.length} | Packages: ${packages.length}`);
  console.log('Demo Accounts (do NOT use in production):');
  console.log(`  Admin:   director@scholarb.demo / ${process.env.SEED_ADMIN_PASSWORD ? '[from env]' : adminPassword}`);
  console.log(`  Tutor:   tutor1@scholarb.demo   / ${process.env.SEED_DEMO_PASSWORD ? '[from env]' : demoPassword}`);
  console.log(`  Student: student1@scholarb.demo / ${process.env.SEED_DEMO_PASSWORD ? '[from env]' : demoPassword}`);
  console.log(`  Parent:  parent1@scholarb.demo  / ${process.env.SEED_DEMO_PASSWORD ? '[from env]' : demoPassword}`);
  console.log('====================================================');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
