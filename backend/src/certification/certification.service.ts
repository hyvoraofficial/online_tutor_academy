import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CertificationService {
  constructor(private readonly prisma: PrismaService) {}

  async listTemplates(academyId: string) {
    return this.prisma.certificateTemplate.findMany({
      where: { academyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createTemplate(academyId: string, dto: { name: string; description?: string; layoutJson?: any }) {
    if (!dto.name?.trim()) throw new BadRequestException('Template name is required.');
    return this.prisma.certificateTemplate.create({
      data: {
        academyId,
        name: dto.name.trim(),
        description: dto.description || null,
        layoutJson: dto.layoutJson || { brand: 'ScholarB Academy', accentColor: '#ff006e' },
        isActive: true,
      },
    });
  }

  async listCertificates(academyId: string, studentId?: string) {
    const where: any = { academyId };
    if (studentId) where.studentId = studentId;
    return this.prisma.certificate.findMany({
      where,
      include: {
        student: { select: { id: true, admissionNumber: true, user: { select: { firstName: true, lastName: true } } } },
        course: { select: { id: true, name: true, code: true, category: true, skillTags: true } },
        template: { select: { id: true, name: true } },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  async listMyCertificates(academyId: string, userId: string) {
    const student = await this.prisma.student.findFirst({ where: { academyId, userId, deletedAt: null } });
    if (!student) return [];
    return this.listCertificates(academyId, student.id);
  }

  async issueCertificate(
    academyId: string,
    dto: {
      studentId: string;
      courseId: string;
      templateId?: string;
      title?: string;
      skillsAchieved?: string[];
      minProgressPercent?: number;
    },
    actorId: string,
  ) {
    const [student, course, enrollment] = await Promise.all([
      this.prisma.student.findFirst({ where: { id: dto.studentId, academyId, deletedAt: null }, include: { user: { select: { id: true, firstName: true, lastName: true } } } }),
      this.prisma.course.findFirst({ where: { id: dto.courseId, academyId, deletedAt: null } }),
      this.prisma.courseEnrollment.findUnique({
        where: { uq_course_enrollment_student_course: { studentId: dto.studentId, courseId: dto.courseId } },
      }),
    ]);

    if (!student) throw new NotFoundException('Student not found.');
    if (!course) throw new NotFoundException('Course not found.');
    if (!enrollment || enrollment.status === 'CANCELLED') {
      throw new BadRequestException('Certificate requires an active or completed course enrollment.');
    }

    const minProgress = dto.minProgressPercent ?? 80;
    if (enrollment.progressPercent < minProgress && enrollment.status !== 'COMPLETED') {
      throw new BadRequestException(
        `Student progress (${enrollment.progressPercent}%) has not met the required ${minProgress}% eligibility threshold.`,
      );
    }

    const existing = await this.prisma.certificate.findUnique({
      where: { uq_certificate_student_course: { studentId: student.id, courseId: course.id } },
    });
    if (existing && existing.status === 'ISSUED') {
      throw new ConflictException('A valid certificate has already been issued for this student and course.');
    }

    const code = `SB-CERT-${new Date().getUTCFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const skills =
      Array.isArray(dto.skillsAchieved) && dto.skillsAchieved.length > 0
        ? dto.skillsAchieved
        : Array.isArray(course.skillTags)
        ? course.skillTags
        : [];

    const cert = await this.prisma.$transaction(async (tx) => {
      const created = existing
        ? await tx.certificate.update({
            where: { id: existing.id },
            data: {
              certificateCode: code,
              title: dto.title || `Certificate of Completion — ${course.name}`,
              skillsAchieved: skills,
              eligibilityJson: {
                enrollmentId: enrollment.id,
                progressPercent: enrollment.progressPercent,
                minProgressPercent: minProgress,
                verifiedAt: new Date().toISOString(),
              },
              status: 'ISSUED',
              issuedById: actorId,
              issuedAt: new Date(),
              revokedAt: null,
              revokeReason: null,
            },
          })
        : await tx.certificate.create({
            data: {
              academyId,
              studentId: student.id,
              courseId: course.id,
              templateId: dto.templateId || null,
              certificateCode: code,
              title: dto.title || `Certificate of Completion — ${course.name}`,
              skillsAchieved: skills,
              eligibilityJson: {
                enrollmentId: enrollment.id,
                progressPercent: enrollment.progressPercent,
                minProgressPercent: minProgress,
                verifiedAt: new Date().toISOString(),
              },
              status: 'ISSUED',
              issuedById: actorId,
            },
          });

      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: 'CERTIFICATE_ISSUED',
          entityType: 'certificate',
          entityId: created.id,
          audienceUserIds: [student.user.id],
          payload: { studentId: student.id, courseId: course.id, certificateCode: code },
        },
      });

      await tx.auditLog.create({
        data: {
          academyId,
          actorId,
          action: 'CERTIFICATE_ISSUED',
          entityType: 'certificate',
          entityId: created.id,
          changes: { studentId: student.id, courseId: course.id, certificateCode: code },
        },
      });

      return created;
    });

    return cert;
  }

  async revokeCertificate(academyId: string, id: string, reason: string, actorId: string) {
    const cert = await this.prisma.certificate.findFirst({ where: { id, academyId } });
    if (!cert) throw new NotFoundException('Certificate not found.');
    const updated = await this.prisma.certificate.update({
      where: { id },
      data: { status: 'REVOKED', revokedAt: new Date(), revokeReason: reason || 'Revoked by administrator' },
    });
    await this.prisma.auditLog.create({
      data: {
        academyId,
        actorId,
        action: 'CERTIFICATE_REVOKED',
        entityType: 'certificate',
        entityId: id,
        changes: { reason: updated.revokeReason },
      },
    });
    return updated;
  }

  /** Minimal public verification disclosure — exposes zero email, phone, or wallet details. */
  async verifyPublic(certificateCode: string) {
    const cert = await this.prisma.certificate.findUnique({
      where: { certificateCode: certificateCode.trim().toUpperCase() },
      include: {
        student: { select: { user: { select: { firstName: true, lastName: true } } } },
        course: { select: { name: true, category: true } },
        academy: { select: { name: true } },
      },
    });
    if (!cert) return { valid: false, status: 'NOT_FOUND' };
    return {
      valid: cert.status === 'ISSUED',
      status: cert.status,
      certificateCode: cert.certificateCode,
      title: cert.title,
      recipientName: `${cert.student.user.firstName} ${cert.student.user.lastName}`,
      courseName: cert.course.name,
      category: cert.course.category,
      institution: cert.academy.name,
      skillsAchieved: cert.skillsAchieved,
      issuedAt: cert.issuedAt,
      revokedAt: cert.revokedAt,
    };
  }
}
