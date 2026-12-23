import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcrypt';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { ReconciliationService } from '../src/ledger/reconciliation.service';

/**
 * Presentation Credential Setter — STRICTLY local scholarb_demo_clean + APP_MODE=demo ONLY.
 * Saves original strong credentials to backend/.demo-credentials.strong.backup.json (mode 0600)
 * so they can be restored immediately after the presentation.
 * Does NOT create duplicate users and does NOT alter financial balances.
 */
const DEMO_MAP: Array<{ username: string; password: string; email: string; portal: string; role: string; name: string }> = [
  { username: 'admin', password: 'admin', email: 'director@scholarb.example', portal: 'Admin', role: 'Director', name: 'Abhilash Panda' },
  { username: 'finance', password: 'finance', email: 'finance@scholarb.example', portal: 'Admin', role: 'Finance Manager', name: 'Raghav Menon' },
  { username: 'coordinator', password: 'coordinator', email: 'coordinator@scholarb.example', portal: 'Admin', role: 'Academic Coordinator', name: 'Priya Nair' },
  { username: 'tutor', password: 'tutor', email: 'suresh.cnc@scholarb.example', portal: 'Tutor', role: 'Manufacturing & CNC', name: 'Suresh Verma' },
  { username: 'tutor2', password: 'tutor2', email: 'nisha.music@scholarb.example', portal: 'Tutor', role: 'Music & Guitar', name: 'Nisha Kulkarni' },
  { username: 'tutor3', password: 'tutor3', email: 'dev.cad@scholarb.example', portal: 'Tutor', role: 'CAD & 3D Printing', name: 'Dev Sharma' },
  { username: 'tutor4', password: 'tutor4', email: 'anita.tech@scholarb.example', portal: 'Tutor', role: 'Programming & Robotics', name: 'Anita Desai' },
  { username: 'student', password: 'student', email: 'aarav@student.scholarb.example', portal: 'Student', role: 'Aarav Patel', name: 'Aarav Patel' },
  { username: 'student2', password: 'student2', email: 'ananya@student.scholarb.example', portal: 'Student', role: 'Ananya Iyer', name: 'Ananya Iyer' },
  { username: 'student3', password: 'student3', email: 'rohan@student.scholarb.example', portal: 'Student', role: 'Rohan Kapoor', name: 'Rohan Kapoor' },
  { username: 'student4', password: 'student4', email: 'meera@student.scholarb.example', portal: 'Student', role: 'Meera Menon', name: 'Meera Menon' },
  { username: 'student5', password: 'student5', email: 'vihaan@student.scholarb.example', portal: 'Student', role: 'Vihaan Reddy', name: 'Vihaan Reddy' },
  { username: 'student6', password: 'student6', email: 'diya@student.scholarb.example', portal: 'Student', role: 'Diya Joshi', name: 'Diya Joshi' },
  { username: 'student7', password: 'student7', email: 'arjun@student.scholarb.example', portal: 'Student', role: 'Arjun Nair', name: 'Arjun Nair' },
  { username: 'student8', password: 'student8', email: 'kavya@student.scholarb.example', portal: 'Student', role: 'Kavya Singh', name: 'Kavya Singh' },
];

async function main() {
  const mode = process.env.APP_MODE;
  const dbUrl = process.env.DATABASE_URL || '';
  if (mode !== 'demo') throw new Error('SECURITY BLOCK: APP_MODE must be "demo".');
  if (!dbUrl.includes('scholarb_demo_clean')) throw new Error('SECURITY BLOCK: DATABASE_URL must target scholarb_demo_clean.');
  if (!dbUrl.includes('127.0.0.1') && !dbUrl.includes('localhost')) throw new Error('SECURITY BLOCK: Only localhost demo DB allowed.');

  const credsPath = path.join(__dirname, '..', '.demo-credentials.local.json');
  const backupPath = path.join(__dirname, '..', '.demo-credentials.strong.backup.json');
  if (fs.existsSync(credsPath) && !fs.existsSync(backupPath)) {
    fs.copyFileSync(credsPath, backupPath);
    fs.chmodSync(backupPath, 0o600);
    console.log('Backed up strong unique credentials to backend/.demo-credentials.strong.backup.json');
  }

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const prisma = app.get(PrismaService);
    const reconciliationService = app.get(ReconciliationService);
    const academy = await prisma.academy.findFirstOrThrow({ where: { subdomain: 'scholarb' } });
    const academyId = academy.id;

    // 1. Update bcrypt password hashes for all 15 existing accounts (zero duplicates!)
    for (const m of DEMO_MAP) {
      const user = await prisma.user.findFirstOrThrow({ where: { academyId, email: m.email } });
      const hash = await bcrypt.hash(m.password, 12);
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hash, refreshToken: null } });
    }
    console.log('Updated bcrypt password hashes for 15 existing accounts in scholarb_demo_clean.');

    // 2. Ensure rich interconnected presentation records for student (Aarav) <-> tutor (Suresh)
    const director = await prisma.user.findFirstOrThrow({ where: { academyId, email: 'director@scholarb.example' } });
    const aaravUser = await prisma.user.findFirstOrThrow({ where: { academyId, email: 'aarav@student.scholarb.example' } });
    const sureshUser = await prisma.user.findFirstOrThrow({ where: { academyId, email: 'suresh.cnc@scholarb.example' } });
    const aarav = await prisma.student.findFirstOrThrow({ where: { academyId, userId: aaravUser.id } });
    const suresh = await prisma.teacher.findFirstOrThrow({ where: { academyId, userId: sureshUser.id } });
    const cncCourse = await prisma.course.findFirstOrThrow({ where: { academyId, code: 'SB-CNC-101' } });
    const cncSubject = await prisma.subject.findFirstOrThrow({ where: { academyId, courseId: cncCourse.id } });
    const batch = await prisma.batch.findFirstOrThrow({ where: { academyId } });

    // Tutor Allocation linking Suresh -> Aarav on CNC
    const existingAlloc = await prisma.tutorAllocation.findFirst({
      where: { academyId, studentId: aarav.id, teacherId: suresh.id, subjectId: cncSubject.id },
    });
    if (!existingAlloc) {
      await prisma.tutorAllocation.create({
        data: {
          academyId,
          studentId: aarav.id,
          teacherId: suresh.id,
          subjectId: cncSubject.id,
          status: 'active',
          assignedById: director.id,
          matchScore: 96,
          matchReasons: ['Subject expertise: CNC & Manufacturing', 'Timezone match: Asia/Kolkata'],
        },
      });
    }

    // Upcoming Tutoring Session (tomorrow 10:00 IST) with Aarav as participant
    const existingSess = await prisma.tutoringSession.findFirst({
      where: { academyId, teacherId: suresh.id, title: 'CNC G-Code & Toolpath Live Lab' },
    });
    if (!existingSess) {
      const start = new Date(Date.now() + 24 * 3600_000);
      start.setUTCHours(4, 30, 0, 0); // 10:00 IST
      const end = new Date(start.getTime() + 60 * 60_000);
      await prisma.tutoringSession.create({
        data: {
          academyId,
          teacherId: suresh.id,
          subjectId: cncSubject.id,
          sessionType: 'regular',
          title: 'CNC G-Code & Toolpath Live Lab',
          scheduledStartAt: start,
          scheduledEndAt: end,
          scheduledDurationMinutes: 60,
          originTimezone: 'Asia/Kolkata',
          status: 'scheduled',
          meetingProvider: 'jitsi',
          participants: {
            create: { studentId: aarav.id, role: 'student' },
          },
        },
      });
    }

    // Sample Assignment on CNC subject
    const existingAsgn = await prisma.assignment.findFirst({
      where: { academyId, title: 'CNC Milling Safety & G-Code Exercise 1' },
    });
    if (!existingAsgn) {
      await prisma.assignment.create({
        data: {
          academyId,
          subjectId: cncSubject.id,
          batchId: batch.id,
          teacherId: suresh.id,
          title: 'CNC Milling Safety & G-Code Exercise 1',
          description: 'Write a 15-line G-code contour path for a 50mm x 50mm aluminum plate and list 5 mandatory safety checks.',
          dueDate: new Date(Date.now() + 5 * 86400_000),
          maxMarks: 25,
        },
      });
    }

    // Save active local presentation credentials metadata (gitignored, mode 0600)
    fs.writeFileSync(
      credsPath,
      JSON.stringify({ note: 'LOCAL PRESENTATION DEMO ONLY - DO NOT COMMIT', activeMode: 'presentation_simple', accounts: DEMO_MAP }, null, 2),
      { mode: 0o600 },
    );

    const rec: any = await reconciliationService.runReconciliation(academyId, director.id);
    console.log(`Reconciliation: ${rec.status} | checked=${rec.checkedRecords} | discrepancies=${rec.discrepancyCount}`);
    if (rec.status !== 'BALANCED') throw new Error('Reconciliation mismatch!');
    console.log('SUCCESS: Presentation accounts & linked data configured cleanly.');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
