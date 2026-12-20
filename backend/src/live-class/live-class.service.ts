import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLiveClassDto } from './dto/create-live-class.dto';
import { UpdateLiveClassDto } from './dto/update-live-class.dto';
import { QueryLiveClassDto } from './dto/query-live-class.dto';
import {
  type LiveClassVideoProvider,
  LIVE_CLASS_VIDEO_PROVIDER,
} from './providers/live-class-video-provider.interface';

@Injectable()
export class LiveClassService {
  private readonly logger = new Logger(LiveClassService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LIVE_CLASS_VIDEO_PROVIDER)
    private readonly videoProvider: LiveClassVideoProvider,
  ) {}

  // =========================================================================
  // HELPER: Validate Course -> Batch -> Subject -> Teacher Hierarchy & Tenant
  // =========================================================================
  private async validateHierarchyAndTenant(
    academyId: string,
    user: any,
    dto: {
      courseId: string;
      batchId: string;
      subjectId: string;
      teacherId?: string;
    },
  ): Promise<{ resolvedTeacherId: string }> {
    // 1. Validate Course
    const course = await this.prisma.course.findFirst({
      where: { id: dto.courseId, academyId, deletedAt: null },
    });
    if (!course) {
      throw new BadRequestException(
        'The selected Course does not exist in this Academy.',
      );
    }

    // 2. Validate Batch belongs to Course and Academy
    const batch = await this.prisma.batch.findFirst({
      where: {
        id: dto.batchId,
        courseId: dto.courseId,
        academyId,
        deletedAt: null,
      },
    });
    if (!batch) {
      throw new BadRequestException(
        'The selected Batch does not belong to the selected Course or Academy.',
      );
    }

    // 3. Validate Subject belongs to Course and Academy
    const subject = await this.prisma.subject.findFirst({
      where: {
        id: dto.subjectId,
        courseId: dto.courseId,
        academyId,
        deletedAt: null,
      },
    });
    if (!subject) {
      throw new BadRequestException(
        'The selected Subject does not belong to the selected Course or Academy.',
      );
    }

    // 4. Resolve and Validate Teacher
    let resolvedTeacherId = dto.teacherId;

    if (user.role === 'TEACHER') {
      const teacherProfile = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacherProfile) {
        throw new ForbiddenException(
          'Teacher profile not linked or unauthorized in this Academy.',
        );
      }
      resolvedTeacherId = teacherProfile.id;

      // Check assignment in TeacherSubject table (if assignments are configured)
      const assignmentCount = await this.prisma.teacherSubject.count({
        where: { teacherId: resolvedTeacherId, academyId, deletedAt: null },
      });

      if (assignmentCount > 0) {
        const isAssigned = await this.prisma.teacherSubject.findFirst({
          where: {
            teacherId: resolvedTeacherId,
            courseId: dto.courseId,
            batchId: dto.batchId,
            subjectId: dto.subjectId,
            academyId,
            deletedAt: null,
          },
        });

        if (!isAssigned) {
          throw new ForbiddenException(
            'You are not assigned to teach this Subject for the selected Batch.',
          );
        }
      }
    } else {
      // Admin creating the live class
      if (!resolvedTeacherId) {
        throw new BadRequestException(
          'Teacher selection is required when creating a Live Class.',
        );
      }
      const teacher = await this.prisma.teacher.findFirst({
        where: { id: resolvedTeacherId, academyId, deletedAt: null },
      });
      if (!teacher) {
        throw new BadRequestException(
          'The selected Teacher does not belong to this Academy.',
        );
      }
    }

    return { resolvedTeacherId };
  }

  // =========================================================================
  // 1. CREATE LIVE CLASS
  // =========================================================================
  async create(academyId: string, user: any, dto: CreateLiveClassDto) {
    const { resolvedTeacherId } = await this.validateHierarchyAndTenant(
      academyId,
      user,
      dto,
    );

    // Validate scheduled start time
    const startTime = new Date(dto.scheduledStartTime);
    if (isNaN(startTime.getTime())) {
      throw new BadRequestException('Invalid scheduled start time.');
    }

    let endTime: Date | null = null;
    if (dto.scheduledEndTime) {
      endTime = new Date(dto.scheduledEndTime);
      if (isNaN(endTime.getTime()) || endTime <= startTime) {
        throw new BadRequestException(
          'Scheduled end time must be after scheduled start time.',
        );
      }
    }

    // Create Live Class record
    const liveClass = await this.prisma.liveClass.create({
      data: {
        academyId,
        courseId: dto.courseId,
        batchId: dto.batchId,
        subjectId: dto.subjectId,
        teacherId: resolvedTeacherId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        scheduledStartTime: startTime,
        scheduledEndTime: endTime,
        status: 'scheduled',
        meetingProvider: dto.meetingProvider || 'in_app',
        meetingRoomId: dto.meetingRoomId || `room-${Date.now().toString(36)}`,
        meetingPassword: dto.meetingPassword || null,
        joinUrl: dto.joinUrl || null,
        hostUrl: dto.hostUrl || null,
      },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: {
          select: { id: true, name: true, code: true, subjectType: true },
        },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    // Notify enrolled batch students in-app
    this.notifyBatchStudents(
      academyId,
      dto.batchId,
      'New Live Class Scheduled',
      `Live Class "${liveClass.title}" has been scheduled for ${startTime.toLocaleString()}.`,
    ).catch((err) =>
      this.logger.warn(`Failed to notify batch students: ${err.message}`),
    );

    return liveClass;
  }

  // =========================================================================
  // 2. LIST LIVE CLASSES (With Filters & Role-Aware Scoping)
  // =========================================================================
  async findAll(academyId: string, user: any, query: QueryLiveClassDto) {
    const page = query.page ? Math.max(1, parseInt(String(query.page), 10)) : 1;
    const limit = query.limit
      ? Math.max(1, Math.min(100, parseInt(String(query.limit), 10)))
      : 50;
    const skip = (page - 1) * limit;

    const where: any = {
      academyId,
      deletedAt: null,
    };

    // Role-based scoping
    if (user.role === 'STUDENT') {
      const student = await this.prisma.student.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!student) {
        return { items: [], meta: { total: 0, page, limit, totalPages: 0 } };
      }
      where.batchId = student.batchId;
    } else if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher) {
        return { items: [], meta: { total: 0, page, limit, totalPages: 0 } };
      }
      where.teacherId = teacher.id;
    }

    // Apply explicit query filters
    if (query.courseId) where.courseId = query.courseId;
    if (query.batchId && user.role !== 'STUDENT') where.batchId = query.batchId;
    if (query.subjectId) where.subjectId = query.subjectId;
    if (query.teacherId && user.role !== 'STUDENT')
      where.teacherId = query.teacherId;
    if (query.status && query.status !== 'all')
      where.status = query.status.toLowerCase();

    // Specific date filter (YYYY-MM-DD)
    if (query.date) {
      const startOfDay = new Date(`${query.date}T00:00:00.000Z`);
      const endOfDay = new Date(`${query.date}T23:59:59.999Z`);
      where.scheduledStartTime = {
        gte: startOfDay,
        lte: endOfDay,
      };
    }

    // Quick time-based filter
    if (query.timeFilter) {
      const now = new Date();
      const todayStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
      );
      const todayEnd = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
      );

      if (query.timeFilter === 'live') {
        where.status = 'live';
      } else if (query.timeFilter === 'today') {
        where.scheduledStartTime = { gte: todayStart, lte: todayEnd };
      } else if (query.timeFilter === 'upcoming') {
        where.scheduledStartTime = { gte: now };
        where.status = { in: ['scheduled', 'live'] };
      } else if (query.timeFilter === 'past') {
        where.OR = [
          { status: 'completed' },
          { status: 'cancelled' },
          { scheduledStartTime: { lt: now }, status: 'scheduled' },
        ];
      }
    }

    // Search keyword
    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.liveClass.count({ where }),
      this.prisma.liveClass.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ scheduledStartTime: 'asc' }],
        include: {
          course: { select: { id: true, name: true, code: true } },
          batch: { select: { id: true, name: true, code: true } },
          subject: {
            select: { id: true, name: true, code: true, subjectType: true },
          },
          teacher: {
            select: {
              id: true,
              employeeNumber: true,
              user: {
                select: { firstName: true, lastName: true, email: true },
              },
            },
          },
          recordedClasses: {
            where: { deletedAt: null },
            select: { id: true, title: true, status: true, durationSeconds: true },
          },
          _count: { select: { attendances: true } },
        },
      }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // =========================================================================
  // 3. GET SINGLE LIVE CLASS DETAILS
  // =========================================================================
  async findOne(academyId: string, user: any, id: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: {
          select: { id: true, name: true, code: true, subjectType: true },
        },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
        recordedClasses: {
          where: { deletedAt: null },
          select: { id: true, title: true, status: true, durationSeconds: true },
        },
        attendances: {
          include: {
            student: {
              select: {
                id: true,
                admissionNumber: true,
                rollNumber: true,
                user: {
                  select: { firstName: true, lastName: true, email: true },
                },
              },
            },
          },
        },
      },
    });

    if (!liveClass) {
      throw new NotFoundException(
        `Live class with ID "${id}" not found in this Academy.`,
      );
    }

    // Student batch boundary check & strip sensitive host/attendance fields
    if (user.role === 'STUDENT') {
      const student = await this.prisma.student.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!student || student.batchId !== liveClass.batchId) {
        throw new ForbiddenException(
          'You do not have permission to view classes for this Batch.',
        );
      }
      const { attendances, hostUrl, meetingPassword, ...safeLiveClass } = liveClass;
      return safeLiveClass;
    }

    return liveClass;
  }

  // =========================================================================
  // 4. UPDATE LIVE CLASS
  // =========================================================================
  async update(
    academyId: string,
    user: any,
    id: string,
    dto: UpdateLiveClassDto,
  ) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!liveClass) {
      throw new NotFoundException(`Live class with ID "${id}" not found.`);
    }

    if (liveClass.status === 'completed' || liveClass.status === 'cancelled') {
      throw new BadRequestException(
        `Cannot edit a class that is already marked as "${liveClass.status}".`,
      );
    }

    // If teacher, check ownership
    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher || liveClass.teacherId !== teacher.id) {
        throw new ForbiddenException(
          'You can only modify Live Classes assigned to you.',
        );
      }
    }

    const updateData: any = {};
    if (dto.title !== undefined) updateData.title = dto.title.trim();
    if (dto.description !== undefined)
      updateData.description = dto.description?.trim() || null;
    if (dto.meetingProvider !== undefined)
      updateData.meetingProvider = dto.meetingProvider;
    if (dto.meetingRoomId !== undefined)
      updateData.meetingRoomId = dto.meetingRoomId;
    if (dto.meetingPassword !== undefined)
      updateData.meetingPassword = dto.meetingPassword;
    if (dto.joinUrl !== undefined) updateData.joinUrl = dto.joinUrl;
    if (dto.hostUrl !== undefined) updateData.hostUrl = dto.hostUrl;

    if (dto.scheduledStartTime !== undefined) {
      const startTime = new Date(dto.scheduledStartTime);
      if (isNaN(startTime.getTime()))
        throw new BadRequestException('Invalid scheduled start time.');
      updateData.scheduledStartTime = startTime;
    }

    if (dto.scheduledEndTime !== undefined) {
      if (dto.scheduledEndTime) {
        const endTime = new Date(dto.scheduledEndTime);
        if (isNaN(endTime.getTime()))
          throw new BadRequestException('Invalid scheduled end time.');
        updateData.scheduledEndTime = endTime;
      } else {
        updateData.scheduledEndTime = null;
      }
    }

    return this.prisma.liveClass.update({
      where: { id },
      data: updateData,
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });
  }

  // =========================================================================
  // 5. LIFECYCLE: START CLASS (SCHEDULED -> LIVE)
  // =========================================================================
  async startClass(academyId: string, user: any, id: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    if (!liveClass) {
      throw new NotFoundException(`Live class not found.`);
    }

    // Teacher ownership check
    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher || liveClass.teacherId !== teacher.id) {
        throw new ForbiddenException(
          'You can only start your own Live Classes.',
        );
      }
    }

    // State transition validation
    if (liveClass.status === 'completed') {
      throw new BadRequestException(
        'Cannot start a class that is already COMPLETED.',
      );
    }
    if (liveClass.status === 'cancelled') {
      throw new BadRequestException(
        'Cannot start a class that has been CANCELLED.',
      );
    }
    if (liveClass.status === 'live') {
      return liveClass; // Idempotent
    }

    // Ensure room is created / initialized via Provider
    let meetingRoomId = liveClass.meetingRoomId;
    let joinUrl = liveClass.joinUrl;
    let hostUrl = liveClass.hostUrl;

    try {
      const room = await this.videoProvider.createRoom({
        id: liveClass.id,
        title: liveClass.title,
        academyId,
        meetingRoomId: liveClass.meetingRoomId,
        meetingPassword: liveClass.meetingPassword,
      });
      meetingRoomId = room.roomId;
      if (room.joinUrl) joinUrl = room.joinUrl;
      if (room.hostUrl) hostUrl = room.hostUrl;
    } catch (err: any) {
      this.logger.warn(`Provider room creation warning: ${err.message}`);
    }

    const updated = await this.prisma.liveClass.update({
      where: { id },
      data: {
        status: 'live',
        actualStartTime: new Date(),
        meetingRoomId,
        joinUrl,
        hostUrl,
      },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    // Notify batch students that class is LIVE NOW
    this.notifyBatchStudents(
      academyId,
      liveClass.batchId,
      'Live Class Started',
      `"${liveClass.title}" is now LIVE. Join your session now.`,
    ).catch((err) =>
      this.logger.warn(`Failed to dispatch live notification: ${err.message}`),
    );

    return updated;
  }

  // =========================================================================
  // 6. LIFECYCLE: COMPLETE CLASS (LIVE/SCHEDULED -> COMPLETED)
  // =========================================================================
  async completeClass(academyId: string, user: any, id: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!liveClass) {
      throw new NotFoundException(`Live class not found.`);
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher || liveClass.teacherId !== teacher.id) {
        throw new ForbiddenException(
          'You can only complete your own Live Classes.',
        );
      }
    }

    if (liveClass.status === 'completed') {
      return liveClass; // Idempotent
    }
    if (liveClass.status === 'cancelled') {
      throw new BadRequestException('Cannot complete a CANCELLED class.');
    }

    if (liveClass.meetingRoomId) {
      try {
        await this.videoProvider.endRoom(liveClass.meetingRoomId);
      } catch (err: any) {
        this.logger.warn(`Provider endRoom warning: ${err.message}`);
      }
    }

    return this.prisma.liveClass.update({
      where: { id },
      data: {
        status: 'completed',
        actualEndTime: new Date(),
      },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });
  }

  // =========================================================================
  // 7. LIFECYCLE: CANCEL CLASS (SCHEDULED -> CANCELLED)
  // =========================================================================
  async cancelClass(academyId: string, user: any, id: string, reason?: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!liveClass) {
      throw new NotFoundException(`Live class not found.`);
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher || liveClass.teacherId !== teacher.id) {
        throw new ForbiddenException(
          'You can only cancel your own Live Classes.',
        );
      }
    }

    if (liveClass.status === 'completed') {
      throw new BadRequestException(
        'Cannot cancel a class that has already been COMPLETED.',
      );
    }
    if (liveClass.status === 'cancelled') {
      return liveClass; // Idempotent
    }

    if (liveClass.meetingRoomId) {
      try {
        await this.videoProvider.endRoom(liveClass.meetingRoomId);
      } catch (err: any) {
        this.logger.warn(`Provider endRoom warning: ${err.message}`);
      }
    }

    const updated = await this.prisma.liveClass.update({
      where: { id },
      data: {
        status: 'cancelled',
      },
    });

    // Notify batch students
    this.notifyBatchStudents(
      academyId,
      liveClass.batchId,
      'Live Class Cancelled',
      `Live Class "${liveClass.title}" has been cancelled.${reason ? ` Reason: ${reason}` : ''}`,
    ).catch((err) =>
      this.logger.warn(
        `Failed to dispatch cancellation notice: ${err.message}`,
      ),
    );

    return updated;
  }

  // =========================================================================
  // 8. SOFT DELETE CLASS
  // =========================================================================
  async remove(academyId: string, user: any, id: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!liveClass) {
      throw new NotFoundException(`Live class not found.`);
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher || liveClass.teacherId !== teacher.id) {
        throw new ForbiddenException(
          'You can only delete your own Live Classes.',
        );
      }
    }

    return this.prisma.liveClass.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // =========================================================================
  // 9. HOST ACCESS (TEACHER / ACADEMY ADMIN)
  // =========================================================================
  async getHostAccess(academyId: string, user: any, id: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    if (!liveClass) {
      throw new NotFoundException(`Live class not found.`);
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher || liveClass.teacherId !== teacher.id) {
        throw new ForbiddenException('You can only host your own Live Classes.');
      }
    } else if (user.role === 'STUDENT') {
      throw new ForbiddenException('Students cannot access host controls.');
    }

    if (liveClass.status === 'completed') {
      throw new BadRequestException('Cannot host a class that is already COMPLETED.');
    }
    if (liveClass.status === 'cancelled') {
      throw new BadRequestException('Cannot host a class that has been CANCELLED.');
    }

    // If still scheduled, auto-transition to LIVE
    let currentClass = liveClass;
    if (liveClass.status === 'scheduled') {
      currentClass = (await this.startClass(academyId, user, id)) as any;
    }

    const classroom = await this.videoProvider.generateHostAccess(
      currentClass,
      user,
    );

    return {
      liveClass: currentClass,
      classroom,
    };
  }

  // =========================================================================
  // 10. ATTENDANCE & PARTICIPANT CLASSROOM JOIN / LEAVE
  // =========================================================================
  async recordJoin(academyId: string, user: any, classId: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id: classId, academyId, deletedAt: null },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            employeeNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    if (!liveClass) throw new NotFoundException('Live class not found.');

    if (liveClass.status === 'cancelled') {
      throw new BadRequestException('This live class has been cancelled.');
    }
    if (liveClass.status === 'completed') {
      throw new BadRequestException('This live class has already ended.');
    }

    let attendance: any = null;

    if (user.role === 'STUDENT') {
      if (liveClass.status !== 'live') {
        throw new BadRequestException(
          'Class is not live yet. Please wait for the teacher to start the session.',
        );
      }

      const student = await this.prisma.student.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!student) throw new ForbiddenException('Student record not found.');

      if (student.batchId !== liveClass.batchId) {
        throw new ForbiddenException('You do not belong to this class batch.');
      }

      attendance = await this.prisma.liveClassAttendance.upsert({
        where: {
          uq_live_class_attendance_student: {
            liveClassId: classId,
            studentId: student.id,
          },
        },
        create: {
          academyId,
          liveClassId: classId,
          studentId: student.id,
          joinedAt: new Date(),
        },
        update: {
          joinedAt: new Date(),
        },
      });
    }

    const classroom = await this.videoProvider.generateParticipantAccess(
      liveClass,
      user,
    );

    return {
      liveClass,
      attendance,
      classroom,
    };
  }

  async recordLeave(academyId: string, user: any, classId: string) {
    if (user.role === 'STUDENT') {
      const student = await this.prisma.student.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!student) return { success: false };

      const attendance = await this.prisma.liveClassAttendance.findFirst({
        where: { liveClassId: classId, studentId: student.id, academyId },
      });

      if (attendance) {
        const now = new Date();
        const durationSec = Math.max(
          0,
          Math.floor((now.getTime() - attendance.joinedAt.getTime()) / 1000),
        );
        await this.prisma.liveClassAttendance.update({
          where: { id: attendance.id },
          data: {
            leftAt: now,
            durationSeconds: durationSec,
          },
        });
      }
    }
    return { success: true, message: 'Leave recorded' };
  }

  async getAttendanceReport(academyId: string, user: any, classId: string) {
    if (user.role === 'STUDENT') {
      throw new ForbiddenException(
        'Students are not authorized to view live class attendance reports.',
      );
    }

    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id: classId, academyId, deletedAt: null },
    });
    if (!liveClass) throw new NotFoundException('Live class not found.');

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher || liveClass.teacherId !== teacher.id) {
        throw new ForbiddenException(
          'You are not authorized to view attendance for another teacher\'s class.',
        );
      }
    }

    return this.prisma.liveClassAttendance.findMany({
      where: { liveClassId: classId, academyId, deletedAt: null },
      include: {
        student: {
          select: {
            id: true,
            admissionNumber: true,
            rollNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  // =========================================================================
  // HELPER: Broadcast In-App Notification to Enrolled Batch Students
  // =========================================================================
  private async notifyBatchStudents(
    academyId: string,
    batchId: string,
    title: string,
    message: string,
  ) {
    try {
      const students = await this.prisma.student.findMany({
        where: { batchId, academyId, deletedAt: null },
        select: { userId: true },
      });

      if (students.length === 0) return;

      const notificationsData = students.map((s: { userId: string }) => ({
        academyId,
        userId: s.userId,
        title,
        message,
        type: 'in_app',
        status: 'sent',
      }));

      await this.prisma.notification.createMany({
        data: notificationsData,
      });
    } catch (err: any) {
      this.logger.warn(
        `Failed to dispatch batch notifications: ${err.message}`,
      );
    }
  }

  // =========================================================================
  // 12. GET ASSOCIATED RECORDING FOR LIVE CLASS
  // =========================================================================
  async getAssociatedRecording(academyId: string, user: any, liveClassId: string) {
    const liveClass = await this.prisma.liveClass.findFirst({
      where: { id: liveClassId, academyId, deletedAt: null },
    });

    if (!liveClass) {
      throw new NotFoundException('Live class not found in this academy.');
    }

    const recordedClass = await this.prisma.recordedClass.findFirst({
      where: {
        academyId,
        liveClassId,
        deletedAt: null,
      },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    return recordedClass;
  }
}
