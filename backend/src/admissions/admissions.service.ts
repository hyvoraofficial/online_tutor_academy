import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { normalizeTimezone } from '../common/utils/timezone.util';

const ALLOWED_ADMISSION_STATUSES = [
  'application_received',
  'under_review',
  'consultation_scheduled',
  'requirements_collected',
  'demo_scheduled',
  'demo_completed',
  'package_selected',
  'payment_confirmed',
  'enrolled',
  'tutor_assigned',
  'active_student',
  'rejected',
  'withdrawn',
  'deferred',
];

@Injectable()
export class AdmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly walletService: WalletService,
  ) {}

  private async nextAppNumber(academyId: string): Promise<string> {
    const count = await this.prisma.admissionApplication.count({ where: { academyId } });
    return `ADM-${new Date().getUTCFullYear()}-${String(count + 1).padStart(4, '0')}`;
  }

  async createApplication(academyId: string, dto: any, actorId?: string) {
    const appNumber = await this.nextAppNumber(academyId);
    const app = await this.prisma.admissionApplication.create({
      data: {
        academyId,
        leadId: dto.leadId || null,
        applicationNumber: appNumber,
        coordinatorId: dto.coordinatorId || actorId || null,
        status: 'application_received',
        studentFirstName: dto.studentFirstName,
        studentLastName: dto.studentLastName,
        studentEmail: dto.studentEmail || null,
        studentDob: dto.studentDob ? new Date(dto.studentDob) : null,
        grade: dto.grade || null,
        curriculum: dto.curriculum || null,
        schoolName: dto.schoolName || null,
        country: dto.country || null,
        timezone: normalizeTimezone(dto.timezone),
        parentName: dto.parentName,
        parentEmail: String(dto.parentEmail).trim().toLowerCase(),
        parentPhone: dto.parentPhone,
        subjectRequirements: Array.isArray(dto.subjectRequirements) ? dto.subjectRequirements : [],
        learningObjectives: dto.learningObjectives || null,
        academicChallenges: dto.academicChallenges || null,
        preferredSchedule: dto.preferredSchedule || null,
        tutorPreferences: dto.tutorPreferences || null,
        supportingDocuments: Array.isArray(dto.supportingDocuments) ? dto.supportingDocuments : [],
        selectedPackageId: dto.selectedPackageId || null,
      },
    });

    await this.prisma.admissionStatusHistory.create({
      data: {
        applicationId: app.id,
        fromStatus: null,
        toStatus: 'application_received',
        changedById: actorId || null,
        note: 'Initial admission application created.',
      },
    });

    return app;
  }

  async list(academyId: string, status?: string, search?: string) {
    const where: any = { academyId, deletedAt: null };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { applicationNumber: { contains: search, mode: 'insensitive' } },
        { studentFirstName: { contains: search, mode: 'insensitive' } },
        { studentLastName: { contains: search, mode: 'insensitive' } },
        { parentName: { contains: search, mode: 'insensitive' } },
        { parentEmail: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.admissionApplication.findMany({
      where,
      include: {
        lead: { select: { id: true, leadNumber: true, status: true } },
        statusHistory: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async updateStatus(academyId: string, id: string, dto: { status: string; note?: string }, actorId?: string) {
    if (!ALLOWED_ADMISSION_STATUSES.includes(dto.status)) {
      throw new BadRequestException(`Invalid admission status: ${dto.status}`);
    }
    const existing = await this.prisma.admissionApplication.findFirst({
      where: { id, academyId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Admission application not found.');

    const updated = await this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: dto.status,
        decisionNotes: dto.note ?? existing.decisionNotes,
        approvedAt: dto.status === 'payment_confirmed' || dto.status === 'enrolled' ? new Date() : existing.approvedAt,
        enrolledAt: dto.status === 'enrolled' ? new Date() : existing.enrolledAt,
      },
    });

    await this.prisma.admissionStatusHistory.create({
      data: {
        applicationId: id,
        fromStatus: existing.status,
        toStatus: dto.status,
        changedById: actorId || null,
        note: dto.note || null,
      },
    });

    return updated;
  }

  /**
   * Convert an approved admission into Student + ParentProfile + ParentStudentLink atomically
   * without duplicating existing parent records or student admissions.
   */
  async convertToStudent(academyId: string, applicationId: string, actorId?: string) {
    const app = await this.prisma.admissionApplication.findFirst({
      where: { id: applicationId, academyId, deletedAt: null },
    });
    if (!app) throw new NotFoundException('Admission application not found.');
    if (app.enrolledStudentId) {
      throw new BadRequestException('This application has already been converted to a student record.');
    }

    const defaultBranch = await this.prisma.branch.findFirst({
      where: { academyId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    const defaultCourse = await this.prisma.course.findFirst({
      where: { academyId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    const defaultBatch = await this.prisma.batch.findFirst({
      where: { academyId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    if (!defaultBranch || !defaultCourse || !defaultBatch) {
      throw new BadRequestException(
        'At least one default branch, course, and batch must exist before enrolling a student.',
      );
    }

    const [studentRole, parentRole] = await Promise.all([
      this.prisma.role.findFirst({ where: { code: 'STUDENT', deletedAt: null } }),
      this.prisma.role.findFirst({ where: { code: 'PARENT', deletedAt: null } }),
    ]);
    if (!studentRole || !parentRole) {
      throw new BadRequestException('STUDENT and PARENT roles must be initialized.');
    }

    const studentEmail = (
      app.studentEmail ||
      `${app.studentFirstName}.${app.studentLastName}.${app.applicationNumber.toLowerCase()}@student.scholarb.local`
    ).toLowerCase();

    const tempStudentPwd = crypto.randomBytes(9).toString('base64url');
    const studentHash = await bcrypt.hash(tempStudentPwd, 12);

    return this.prisma.$transaction(async (tx) => {
      // 1. Create student auth user
      const studentUser = await tx.user.create({
        data: {
          academyId,
          email: studentEmail,
          passwordHash: studentHash,
          firstName: app.studentFirstName,
          lastName: app.studentLastName,
          phone: app.parentPhone,
          timezone: app.timezone,
          status: 'active',
          isDefaultPassword: true,
        },
      });
      await tx.userRole.create({
        data: { academyId, userId: studentUser.id, roleId: studentRole.id },
      });

      // 2. Create Student profile
      const admissionNo = `SB-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-5)}`;
      const student = await tx.student.create({
        data: {
          academyId,
          branchId: defaultBranch.id,
          userId: studentUser.id,
          courseId: defaultCourse.id,
          batchId: defaultBatch.id,
          admissionNumber: admissionNo,
          dateOfBirth: app.studentDob || new Date('2012-01-01'),
          parentName: app.parentName,
          parentPhone: app.parentPhone,
          parentEmail: app.parentEmail,
          grade: app.grade,
          curriculum: app.curriculum,
          schoolName: app.schoolName,
          country: app.country,
          timezone: app.timezone,
          learningObjectives: app.learningObjectives,
          academicChallenges: app.academicChallenges,
          studentStatus: 'active',
        },
      });

      // 2b. Atomically provision closed-loop INR wallet + ledger account for enrolled student
      await this.walletService.ensureWalletForStudentTx(
        tx,
        academyId,
        student.id,
        'INR',
        actorId,
      );

      // 3. Reuse or create ParentProfile (prevents duplicate parent records for siblings)
      let parent = await tx.parentProfile.findFirst({
        where: { academyId, email: { equals: app.parentEmail, mode: 'insensitive' }, deletedAt: null },
      });
      if (!parent) {
        const tempParentPwd = crypto.randomBytes(9).toString('base64url');
        const parentHash = await bcrypt.hash(tempParentPwd, 12);
        const nameParts = app.parentName.trim().split(/\s+/);
        const parentUser = await tx.user.create({
          data: {
            academyId,
            email: app.parentEmail,
            passwordHash: parentHash,
            firstName: nameParts[0] || 'Parent',
            lastName: nameParts.slice(1).join(' ') || 'Guardian',
            phone: app.parentPhone,
            timezone: app.timezone,
            // Standalone Parent portal retired: guardian contact preserved without active login
            status: 'inactive',
            isDefaultPassword: true,
          },
        });
        parent = await tx.parentProfile.create({
          data: {
            academyId,
            userId: parentUser.id,
            fullName: app.parentName,
            email: app.parentEmail,
            phone: app.parentPhone,
            country: app.country,
            timezone: app.timezone,
          },
        });
      }

      // 4. Link parent to student with default guardian permissions
      const link = await tx.parentStudentLink.upsert({
        where: { uq_parent_student_link: { parentProfileId: parent.id, studentId: student.id } },
        update: { status: 'active', revokedAt: null },
        create: {
          academyId,
          parentProfileId: parent.id,
          studentId: student.id,
          relationship: 'parent',
          isPrimary: true,
          isVerified: true,
          verifiedById: actorId || null,
          verifiedAt: new Date(),
          status: 'active',
        },
      });
      for (const perm of ['view_academics', 'view_attendance', 'view_schedule', 'manage_billing', 'message_tutor']) {
        await tx.guardianPermission.upsert({
          where: { uq_guardian_permission: { linkId: link.id, permissionCode: perm } },
          update: { allowed: true },
          create: { linkId: link.id, permissionCode: perm, allowed: true },
        });
      }

      // 5. Mark application enrolled + history
      await tx.admissionApplication.update({
        where: { id: applicationId },
        data: {
          status: 'enrolled',
          enrolledStudentId: student.id,
          enrolledAt: new Date(),
        },
      });
      await tx.admissionStatusHistory.create({
        data: {
          applicationId,
          fromStatus: app.status,
          toStatus: 'enrolled',
          changedById: actorId || null,
          note: `Converted to Student ${admissionNo} and linked to parent ${parent.email}.`,
        },
      });
      if (app.leadId) {
        await tx.lead.update({
          where: { id: app.leadId },
          data: { status: 'enrolled', parentProfileId: parent.id, convertedAt: new Date() },
        });
      }

      return {
        studentId: student.id,
        admissionNumber: admissionNo,
        parentProfileId: parent.id,
        parentEmail: parent.email,
      };
    });
  }
}
