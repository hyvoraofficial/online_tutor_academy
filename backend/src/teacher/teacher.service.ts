import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';
import { ApplyLeaveDto } from './dto/apply-leave.dto';
import { ApproveLeaveDto } from './dto/approve-leave.dto';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { SAFE_USER_SELECT } from '../common/constants/safe-select';

function generateSecureTeacherPassword(): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < 16; i++) {
    password += chars.charAt(crypto.randomInt(0, chars.length));
  }
  return password;
}

function getTeacherPassword(_user: any, _employeeNumber: string): string | null {
  return null;
}

@Injectable()
export class TeacherService {
  constructor(private readonly prisma: PrismaService) {}

  async create(academyId: string, dto: CreateTeacherDto) {
    const emailExists = await this.prisma.user.findFirst({
      where: { academyId, email: dto.email, deletedAt: null },
    });
    if (emailExists) {
      throw new BadRequestException(
        `Email "${dto.email}" is already registered.`,
      );
    }

    const employeeExists = await this.prisma.teacher.findFirst({
      where: { academyId, employeeNumber: dto.employeeNumber, deletedAt: null },
    });
    if (employeeExists) {
      throw new BadRequestException(
        `Employee number "${dto.employeeNumber}" is already assigned.`,
      );
    }

    // Lookup default TEACHER role
    let teacherRole = await this.prisma.role.findFirst({
      where: { academyId, code: 'TEACHER', deletedAt: null },
    });

    if (!teacherRole) {
      teacherRole = await this.prisma.role.findFirst({
        where: { academyId: null, code: 'TEACHER', deletedAt: null },
      });
    }

    if (!teacherRole) {
      throw new BadRequestException(
        'Role config for "TEACHER" not initialized.',
      );
    }

    const temporaryPassword = generateSecureTeacherPassword();
    const hashedPassword = await bcrypt.hash(temporaryPassword, 12);

    return this.prisma.$transaction(async (tx: any) => {
      const user = await tx.user.create({
        data: {
          academyId,
          email: dto.email,
          passwordHash: hashedPassword,
          initialPassword: temporaryPassword,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
          status: 'active',
          isEmailVerified: false,
          isDefaultPassword: true,
        },
      });

      await tx.userRole.create({
        data: {
          academyId,
          userId: user.id,
          roleId: teacherRole.id,
        },
      });

      const teacher = await tx.teacher.create({
        data: {
          academyId,
          branchId: dto.branchId || undefined,
          userId: user.id,
          employeeNumber: dto.employeeNumber,
          designation: dto.designation,
          qualification: dto.qualification,
          joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : new Date(),
          salaryStructure: dto.salaryStructure || {},
        },
      });

      return {
        id: teacher.id,
        employeeNumber: teacher.employeeNumber,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        temporaryPassword,
      };
    });
  }

  async findAll(
    academyId: string,
    filters: { search?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 20));
    const skip = (page - 1) * limit;

    const whereClause: any = {
      academyId,
      deletedAt: null,
    };

    if (filters.search) {
      whereClause.OR = [
        { employeeNumber: { contains: filters.search, mode: 'insensitive' } },
        { designation: { contains: filters.search, mode: 'insensitive' } },
        {
          user: {
            OR: [
              { email: { contains: filters.search, mode: 'insensitive' } },
              { firstName: { contains: filters.search, mode: 'insensitive' } },
              { lastName: { contains: filters.search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    const [teachers, total] = await Promise.all([
      this.prisma.teacher.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              status: true,
              initialPassword: true,
            },
          },
          teacherSubjects: {
            where: { deletedAt: null },
            include: {
              subject: { select: { id: true, name: true, code: true } },
              course: { select: { id: true, name: true, code: true } },
              batch: { select: { id: true, name: true } },
            },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.teacher.count({ where: whereClause }),
    ]);

    const formattedTeachers = teachers.map((t: any) => ({
      id: t.id,
      branchId: t.branchId || null,
      employeeNumber: t.employeeNumber,
      designation: t.designation,
      qualification: t.qualification,
      joiningDate: t.joiningDate,
      firstName: t.user?.firstName || '',
      lastName: t.user?.lastName || '',
      email: t.user?.email || '',
      phone: t.user?.phone || '',
      status: t.status,
      user: {
        firstName: t.user?.firstName || '',
        lastName: t.user?.lastName || '',
        email: t.user?.email || '',
        phone: t.user?.phone || '',
      },
      temporaryPassword: getTeacherPassword(t.user, t.employeeNumber),
      subjects: (t.teacherSubjects || [])
        .filter((ts: any) => ts.subject && ts.subject.name)
        .map((ts: any) => ({
          id: ts.subject.id,
          name: ts.subject.name,
          code: ts.subject.code,
          courseName: ts.course?.name || '',
          batchName: ts.batch?.name || '',
          branchId: ts.branchId,
          courseId: ts.courseId,
          subjectId: ts.subjectId,
          batchId: ts.batchId,
        })),
    }));

    return {
      teachers: formattedTeachers,
      meta: {
        total,
        page,
        limit,
      },
    };
  }

  async findOne(academyId: string, id: string) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        user: { select: SAFE_USER_SELECT },
      },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID "${id}" not found.`);
    }

    return {
      id: teacher.id,
      employeeNumber: teacher.employeeNumber,
      designation: teacher.designation,
      qualification: teacher.qualification,
      joiningDate: teacher.joiningDate,
      salaryStructure: teacher.salaryStructure,
      firstName: teacher.user.firstName,
      lastName: teacher.user.lastName,
      email: teacher.user.email,
      phone: teacher.user.phone,
      status: teacher.status,
    };
  }

  async update(academyId: string, id: string, dto: UpdateTeacherDto) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher profile not found.`);
    }

    return this.prisma.$transaction(async (tx: any) => {
      await tx.user.update({
        where: { id: teacher.userId },
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email,
          phone: dto.phone,
        },
      });

      const updated = await tx.teacher.update({
        where: { id },
        data: {
          employeeNumber: dto.employeeNumber,
          designation: dto.designation,
          qualification: dto.qualification,
          joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : undefined,
          salaryStructure: dto.salaryStructure,
        },
        include: { user: { select: SAFE_USER_SELECT } },
      });

      return {
        id: updated.id,
        employeeNumber: updated.employeeNumber,
        firstName: updated.user.firstName,
        lastName: updated.user.lastName,
        email: updated.user.email,
      };
    });
  }

  async remove(academyId: string, id: string, permanent: boolean = false) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id, academyId },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher profile not found.`);
    }

    if (permanent) {
      return this.prisma.$transaction(async (tx: any) => {
        await tx.teacherLeave.deleteMany({ where: { teacherId: id } });
        await tx.teacherSubject.deleteMany({ where: { teacherId: id } });
        await tx.classSchedule.deleteMany({ where: { teacherId: id } });
        await tx.teacher.delete({ where: { id } });
        await tx.userRole.deleteMany({ where: { userId: teacher.userId } });
        await tx.user.delete({ where: { id: teacher.userId } });
        return {
          success: true,
          message: 'Teacher deleted permanently from database.',
        };
      });
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx: any) => {
      await tx.teacher.update({
        where: { id },
        data: { deletedAt: now },
      });

      await tx.user.update({
        where: { id: teacher.userId },
        data: { deletedAt: now },
      });

      await tx.userRole.updateMany({
        where: { userId: teacher.userId, academyId },
        data: { deletedAt: now },
      });

      await tx.teacherLeave.updateMany({
        where: { teacherId: id, academyId },
        data: { deletedAt: now },
      });

      return { id, deleted: true };
    });
  }

  // ==========================================
  // LEAVE OPERATIONS
  // ==========================================

  async applyLeave(academyId: string, teacherId: string, dto: ApplyLeaveDto) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: teacherId, academyId, deletedAt: null },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher profile not found.`);
    }

    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (isNaN(startsAt.getTime()) || isNaN(endsAt.getTime()) || endsAt < startsAt) {
      throw new BadRequestException(
        'Leave end date must be equal to or after the start date.',
      );
    }

    return this.prisma.teacherLeave.create({
      data: {
        academyId,
        teacherId,
        leaveType: dto.leaveType,
        startsAt,
        endsAt,
        status: 'pending',
        reason: dto.reason,
      },
    });
  }

  async findLeaves(
    academyId: string,
    teacherId: string,
    user?: { id: string; role: string },
  ) {
    if (user?.role === 'TEACHER') {
      const own = await this.prisma.teacher.findFirst({
        where: { academyId, userId: user.id, deletedAt: null },
        select: { id: true },
      });
      if (!own || own.id !== teacherId) {
        throw new ForbiddenException(
          'You are not authorized to view another teacher\'s leave history.',
        );
      }
    }

    return this.prisma.teacherLeave.findMany({
      where: { teacherId, academyId, deletedAt: null },
      orderBy: { startsAt: 'desc' },
    });
  }

  async approveLeave(
    academyId: string,
    teacherId: string,
    leaveId: string,
    approvedById: string,
    dto: ApproveLeaveDto,
  ) {
    const leave = await this.prisma.teacherLeave.findFirst({
      where: { id: leaveId, teacherId, academyId, deletedAt: null },
    });

    if (!leave) {
      throw new NotFoundException('Leave application record not found.');
    }

    return this.prisma.teacherLeave.update({
      where: { id: leaveId },
      data: {
        status: dto.status,
        approvedById,
      },
    });
  }

  // ==========================================
  // TIMETABLE & SALARY STRUCTURE
  // ==========================================

  async getTimetable(academyId: string, teacherId: string) {
    const schedules = await this.prisma.classSchedule.findMany({
      where: {
        academyId,
        teacherId,
        deletedAt: null,
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    return schedules.map((s) => ({
      id: s.id,
      dayOfWeek: s.dayOfWeek,
      startTime: s.startTime,
      endTime: s.endTime,
      subjectId: s.subjectId,
      subject: s.subject?.name || '',
      batch: s.batch?.name || '',
      room: s.room || '',
    }));
  }

  async getSalary(
    academyId: string,
    id: string,
    user?: { id: string; role: string },
  ) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id, academyId, deletedAt: null },
      select: { id: true, userId: true, salaryStructure: true },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher profile not found.`);
    }

    if (user?.role === 'TEACHER' && teacher.userId !== user.id) {
      throw new ForbiddenException(
        'You are not authorized to view another teacher\'s salary details.',
      );
    }

    return teacher.salaryStructure;
  }

  async findOneByUser(academyId: string, userId: string) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { academyId, userId, deletedAt: null },
      include: {
        user: { select: SAFE_USER_SELECT },
        branch: true,
        schedules: {
          where: { deletedAt: null },
          include: {
            subject: true,
            batch: true,
          },
        },
        teacherSubjects: {
          where: { deletedAt: null },
          include: {
            subject: true,
            batch: true,
            course: true,
            branch: true,
          },
        },
      },
    });

    if (!teacher) {
      throw new NotFoundException(
        `Teacher profile not found for this user account.`,
      );
    }

    return teacher;
  }
}
