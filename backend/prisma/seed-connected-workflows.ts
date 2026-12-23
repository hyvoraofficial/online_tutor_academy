import 'dotenv/config';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const pool = new Pool({ connectionString: dbUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const academy = await prisma.academy.findUniqueOrThrow({ where: { subdomain: 'scholarb' } });
  const branch = await prisma.branch.findFirstOrThrow({ where: { academyId: academy.id } });
  const course = await prisma.course.findFirstOrThrow({ where: { academyId: academy.id } });
  const batch = await prisma.batch.findFirstOrThrow({ where: { academyId: academy.id } });
  const math = await prisma.subject.findFirstOrThrow({ where: { academyId: academy.id, code: 'MATH' } });
  const phys = await prisma.subject.findFirstOrThrow({ where: { academyId: academy.id, code: 'PHYS' } });

  const adminUser = await prisma.user.findUniqueOrThrow({ where: { uq_users_academy_email: { academyId: academy.id, email: 'director@scholarb.demo' } } });
  const tutorUser = await prisma.user.findUniqueOrThrow({ where: { uq_users_academy_email: { academyId: academy.id, email: 'tutor1@scholarb.demo' } } });
  const student1User = await prisma.user.findUniqueOrThrow({ where: { uq_users_academy_email: { academyId: academy.id, email: 'student1@scholarb.demo' } } });
  const parent1User = await prisma.user.findUniqueOrThrow({ where: { uq_users_academy_email: { academyId: academy.id, email: 'parent1@scholarb.demo' } } });

  const tutor1 = await prisma.teacher.findUniqueOrThrow({ where: { userId: tutorUser.id } });
  const student1 = await prisma.student.findUniqueOrThrow({ where: { userId: student1User.id } });
  const parent1 = await prisma.parentProfile.findUniqueOrThrow({ where: { userId: parent1User.id } });
  const otherStudents = await prisma.student.findMany({ where: { academyId: academy.id, id: { not: student1.id } }, take: 2, orderBy: { admissionNumber: 'asc' } });

  // 1. Ensure TeacherSubject assignments for tutor1 so legacy LiveClass/Attendance/Assignment/Exam portals work out-of-box
  for (const subj of [math, phys]) {
    const ex = await prisma.teacherSubject.findFirst({ where: { teacherId: tutor1.id, subjectId: subj.id, batchId: batch.id } });
    if (!ex) {
      await prisma.teacherSubject.create({
        data: { academyId: academy.id, branchId: branch.id, teacherId: tutor1.id, courseId: course.id, batchId: batch.id, subjectId: subj.id },
      });
    }
  }

  // 2. Ensure TutorAllocation linking tutor1 <-> student1 (+2 peers)
  for (const st of [student1, ...otherStudents]) {
    const ex = await prisma.tutorAllocation.findFirst({ where: { academyId: academy.id, teacherId: tutor1.id, studentId: st.id, subjectId: math.id } });
    if (!ex) {
      await prisma.tutorAllocation.create({
        data: {
          academyId: academy.id,
          teacherId: tutor1.id,
          studentId: st.id,
          subjectId: math.id,
          allocationType: 'primary',
          status: 'active',
          matchScore: 92,
          matchReasons: ['Subject expert (expert)', 'Timezone compatible', 'Active capacity'],
          assignedById: adminUser.id,
        },
      });
    }
  }

  // 3. Ensure Active Hourly Package + CreditAccount (600 min) + PURCHASE Ledger + Invoice for student1
  const pkg = await prisma.tutoringPackage.findFirstOrThrow({ where: { academyId: academy.id, code: 'DEMO-10H' } });
  let sp = await prisma.studentPackage.findFirst({ where: { academyId: academy.id, studentId: student1.id, deletedAt: null } });
  if (!sp) {
    sp = await prisma.studentPackage.create({
      data: {
        academyId: academy.id,
        studentId: student1.id,
        packageId: pkg.id,
        purchasedMinutes: 600,
        consumedMinutes: 0,
        remainingMinutes: 600,
        currency: 'USD',
        purchaseAmountMinor: 25000n,
        activatedAt: new Date(),
        expiresAt: new Date(Date.now() + 90 * 86400000),
        status: 'active',
      },
    });
    const acct = await prisma.creditAccount.create({
      data: { academyId: academy.id, studentId: student1.id, studentPackageId: sp.id, balanceMinutes: 600 },
    });
    await prisma.creditTransaction.create({
      data: {
        academyId: academy.id,
        creditAccountId: acct.id,
        transactionType: 'PURCHASE',
        minutesDelta: 600,
        balanceAfter: 600,
        idempotencyKey: `seed-purchase-${sp.id}`,
        reason: 'Initial 10-Hour Starter Package (Demo)',
        createdById: adminUser.id,
      },
    });
    await prisma.invoice.create({
      data: {
        academyId: academy.id,
        invoiceNumber: 'INV-2026-DEMO01',
        studentId: student1.id,
        parentProfileId: parent1.id,
        studentPackageId: sp.id,
        currency: 'USD',
        subtotalMinor: 25000n,
        taxMinor: 0n,
        discountMinor: 0n,
        totalMinor: 25000n,
        paidMinor: 25000n,
        status: 'paid',
        dueDate: new Date(Date.now() + 7 * 86400000),
        isSimulated: true,
        items: { create: [{ description: '10-Hour Starter Package (600 min)', quantity: 1, unitAmountMinor: 25000n, totalAmountMinor: 25000n }] },
      },
    });
  }

  // 4. Upcoming Tutoring Sessions (ready for Tutor to click "Complete Session" live!)
  const existingSess = await prisma.tutoringSession.count({ where: { academyId: academy.id, teacherId: tutor1.id } });
  if (existingSess === 0) {
    for (const [offsetHrs, title] of [
      [2, '1-on-1 Algebra & Quadratics Mastery'],
      [26, 'Functions & Graphing Practice'],
    ] as const) {
      const start = new Date(Date.now() + offsetHrs * 3600 * 1000);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      await prisma.tutoringSession.create({
        data: {
          academyId: academy.id,
          teacherId: tutor1.id,
          subjectId: math.id,
          title,
          sessionType: 'regular',
          scheduledStartAt: start,
          scheduledEndAt: end,
          scheduledDurationMinutes: 60,
          originTimezone: 'America/New_York',
          status: 'scheduled',
          meetingProvider: 'jitsi',
          meetingRoomId: `ScholarB_demo_${offsetHrs}h`,
          meetingUrl: `https://meet.jit.si/ScholarB_demo_${offsetHrs}h`,
          participants: { create: [{ studentId: student1.id, studentPackageId: sp.id }] },
        },
      });
    }
  }

  // 5. Connected LiveClass + Assignment + Attendance (so /teacher and /student match immediately!)
  const exLive = await prisma.liveClass.findFirst({ where: { academyId: academy.id, teacherId: tutor1.id } });
  if (!exLive) {
    const start = new Date(Date.now() + 3 * 3600 * 1000);
    await prisma.liveClass.create({
      data: {
        academyId: academy.id,
        courseId: course.id,
        batchId: batch.id,
        subjectId: math.id,
        teacherId: tutor1.id,
        title: 'Live Mathematics Review — Linear Equations',
        description: 'Interactive Jitsi session with worked examples and Q&A.',
        scheduledStartTime: start,
        scheduledEndTime: new Date(start.getTime() + 3600 * 1000),
        status: 'scheduled',
        meetingProvider: 'jitsi',
        meetingRoomId: 'ScholarB_Live_Demo_Math1',
        joinUrl: 'https://meet.jit.si/ScholarB_Live_Demo_Math1',
        hostUrl: 'https://meet.jit.si/ScholarB_Live_Demo_Math1',
      },
    });
  }

  const exAsg = await prisma.assignment.findFirst({ where: { academyId: academy.id, teacherId: tutor1.id } });
  if (!exAsg) {
    await prisma.assignment.create({
      data: {
        academyId: academy.id,
        batchId: batch.id,
        subjectId: math.id,
        teacherId: tutor1.id,
        title: 'Quadratic Equations Worksheet #1',
        description: 'Solve exercises 1–10 showing step-by-step factoring or quadratic formula.',
        maxMarks: 100,
        dueDate: new Date(Date.now() + 5 * 86400000),
      },
    });
  }

  // 6. Learning Plan + Progress Report
  const exPlan = await prisma.learningPlan.findFirst({ where: { academyId: academy.id, studentId: student1.id } });
  if (!exPlan) {
    await prisma.learningPlan.create({
      data: {
        academyId: academy.id,
        studentId: student1.id,
        subjectId: math.id,
        title: 'Grade 10 Mathematics Mastery Plan',
        baselineLevel: 'Foundational',
        targetLevel: 'AP Ready',
        objectives: {
          create: [
            { title: 'Master linear systems & inequalities', progressPercent: 85, status: 'in_progress' },
            { title: 'Quadratic factoring & graphing', progressPercent: 55, status: 'in_progress' },
            { title: 'Polynomials & rational functions', progressPercent: 20, status: 'in_progress' },
          ],
        },
        milestones: { create: [{ title: 'Complete Diagnostic Assessment', status: 'achieved', achievedAt: new Date() }] },
      },
    });
  }

  // 7. CRM Leads, Consultation & Demo Bookings
  const leadCount = await prisma.lead.count({ where: { academyId: academy.id } });
  if (leadCount === 0) {
    const src = await prisma.leadSource.findFirst({ where: { academyId: academy.id, code: 'website' } });
    const l1 = await prisma.lead.create({
      data: {
        academyId: academy.id,
        leadSourceId: src?.id,
        assignedToId: adminUser.id,
        leadNumber: 'LD-2026-0001',
        enquiryType: 'parent_admission',
        status: 'demo_scheduled',
        priority: 'high',
        parentName: 'Sample Parent Lead',
        contactName: 'Sample Parent Lead',
        email: 'lead1@example.demo',
        studentName: 'Sample Student A',
        studentGrade: 'Grade 10',
        curriculum: 'AP',
        timezone: 'America/New_York',
        requiredSubjects: ['Mathematics', 'Physics'],
      },
    });
    await prisma.leadFollowUp.create({
      data: { academyId: academy.id, leadId: l1.id, assignedToId: adminUser.id, dueAt: new Date(Date.now() + 86400000), channel: 'email', note: 'Confirm post-demo package preference' },
    });
    await prisma.consultationBooking.create({
      data: { academyId: academy.id, leadId: l1.id, coordinatorId: adminUser.id, scheduledStartAt: new Date(Date.now() + 4 * 3600000), durationMinutes: 15, originTimezone: 'America/New_York', status: 'scheduled', parentExpectation: 'SAT Math prep + weekly homework help' },
    });
    await prisma.demoBooking.create({
      data: { academyId: academy.id, leadId: l1.id, subjectId: math.id, tutorId: tutor1.id, studentName: 'Sample Student A', parentName: 'Sample Parent Lead', parentEmail: 'lead1@example.demo', grade: 'Grade 10', curriculum: 'AP', scheduledStartAt: new Date(Date.now() + 24 * 3600000), scheduledEndAt: new Date(Date.now() + 24.5 * 3600000), durationMinutes: 30, originTimezone: 'America/New_York', status: 'scheduled' },
    });
  }

  // 8. Conversation + Support Ticket linking Parent <-> Tutor <-> Admin
  const convCount = await prisma.conversation.count({ where: { academyId: academy.id } });
  if (convCount === 0) {
    const conv = await prisma.conversation.create({
      data: {
        academyId: academy.id,
        subject: 'Student Demo 1 — Weekly Math Check-In',
        category: 'academic',
        participantIds: [adminUser.id, tutorUser.id, parent1User.id],
        studentId: student1.id,
        lastMessageAt: new Date(),
      },
    });
    await prisma.message.create({ data: { conversationId: conv.id, senderId: tutorUser.id, body: 'Welcome! Excited to start our 1-on-1 Algebra sessions this week.' } });
    await prisma.message.create({ data: { conversationId: conv.id, senderId: parent1User.id, body: 'Thank you! Please let us know how the first diagnostic worksheet goes.' } });
  }

  const tktCount = await prisma.supportTicket.count({ where: { academyId: academy.id } });
  if (tktCount === 0) {
    await prisma.supportTicket.create({
      data: {
        academyId: academy.id,
        ticketNumber: 'TKT-2026-DEMO01',
        raisedById: parent1User.id,
        assignedToId: adminUser.id,
        studentId: student1.id,
        category: 'academic',
        priority: 'normal',
        status: 'open',
        subject: 'Preferred evening slot on Wednesdays',
        description: 'Could we shift future Wednesday tutoring sessions 30 minutes later?',
      },
    });
  }

  console.log('Connected cross-portal workflow data seeded cleanly!');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
