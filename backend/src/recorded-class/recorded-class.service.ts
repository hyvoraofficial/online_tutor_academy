import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../media/storage.service';
import { CreateRecordedClassDto } from './dto/create-recorded-class.dto';
import { UpdateRecordedClassDto } from './dto/update-recorded-class.dto';
import { QueryRecordedClassDto } from './dto/query-recorded-class.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';
import { DefaultRecordingProvider } from './providers/default-recording.provider';
import { randomUUID } from 'crypto';

@Injectable()
export class RecordedClassService {
  private readonly logger = new Logger(RecordedClassService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly recordingProvider: DefaultRecordingProvider,
  ) {}

  // ============================================================================
  // UPLOAD URL GENERATION
  // ============================================================================
  async getUploadUrl(
    academyId: string,
    user: any,
    dto: CreateUploadUrlDto,
  ) {
    const rawExt = (dto.filename.split('.').pop() || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

    const allowedByPurpose: Record<string, string[]> = {
      video: ['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v'],
      thumbnail: ['jpg', 'jpeg', 'png', 'webp'],
      resource: ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'png', 'jpg', 'jpeg'],
    };

    const allowedExts = allowedByPurpose[dto.purpose];
    if (!allowedExts || !rawExt || !allowedExts.includes(rawExt)) {
      throw new BadRequestException(
        `Unsupported file extension ".${rawExt || 'unknown'}" for purpose "${dto.purpose}".`,
      );
    }

    const cleanFileName = `${Date.now()}_${randomUUID().substring(0, 8)}.${rawExt}`;
    const storagePath = `academies/${academyId}/recorded-classes/${dto.purpose}/${cleanFileName}`;

    const signedData = await this.storageService.createSignedUploadUrl(
      'study-materials',
      storagePath,
    );

    if (!signedData?.signedUrl) {
      throw new BadRequestException(
        'Unable to generate signed upload URL from storage backend.',
      );
    }

    return {
      storagePath,
      bucket: 'study-materials',
      signedUrl: signedData.signedUrl,
      token: signedData.token || null,
      maxSizeBytes: 2147483648, // 2GB limit for recorded class uploads
    };
  }

  // ============================================================================
  // CREATE RECORDED CLASS
  // ============================================================================
  async create(
    academyId: string,
    user: any,
    dto: CreateRecordedClassDto,
  ) {
    let {
      courseId,
      batchId,
      subjectId,
      teacherId,
      liveClassId,
      title,
      description,
      chapter,
      topic,
      videoSource = 'upload',
      videoUrl,
      storagePath,
      mediaFileId,
      thumbnailUrl,
      thumbnailId,
      durationSeconds = 0,
      status = 'draft',
      resources = [],
    } = dto;

    // If associated with a Live Class, inherit metadata for organizational linkage and prevent duplicate recordings
    if (liveClassId) {
      const liveClass = await this.prisma.liveClass.findFirst({
        where: { id: liveClassId, academyId, deletedAt: null },
      });

      if (!liveClass) {
        throw new NotFoundException('Specified Live Class was not found in this academy.');
      }

      // Duplicate protection: ensure only one active recording per Live Class
      const existingRecording = await this.prisma.recordedClass.findFirst({
        where: {
          academyId,
          liveClassId,
          deletedAt: null,
        },
      });

      if (existingRecording) {
        throw new BadRequestException('An active recording already exists for this Live Class.');
      }

      courseId = courseId || liveClass.courseId;
      batchId = batchId || liveClass.batchId;
      subjectId = subjectId || liveClass.subjectId;
      teacherId = teacherId || liveClass.teacherId;
      title = title || `Recording: ${liveClass.title}`;
      description = description || liveClass.description || '';
    }

    // Role-specific resolution for teacher
    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId: user.id },
      });
      if (!teacher || teacher.academyId !== academyId) {
        throw new ForbiddenException('Teacher profile not found for this tenant.');
      }
      teacherId = teacher.id;
    } else if (!teacherId) {
      throw new BadRequestException('teacherId is required when creating as Admin.');
    }

    // Tenant & Hierarchy Validation
    await this.validateHierarchy(academyId, courseId, batchId, subjectId, teacherId);

    // Reject cross-tenant storagePath or mediaFileId/thumbnailId references
    if (storagePath && !this.isAllowedTenantStoragePath(academyId, storagePath)) {
      throw new ForbiddenException(
        'storagePath must belong to the current academy storage namespace.',
      );
    }
    for (const refId of [mediaFileId, thumbnailId, ...resources.map((r) => r.mediaFileId)]) {
      if (refId) {
        const asset = await this.prisma.mediaFile.findFirst({
          where: { id: refId, academyId, deletedAt: null },
          select: { id: true },
        });
        if (!asset) {
          throw new BadRequestException(
            'Referenced media file does not exist in this academy.',
          );
        }
      }
    }

    const recordedClass = await this.prisma.recordedClass.create({
      data: {
        academyId,
        courseId,
        batchId,
        subjectId,
        teacherId,
        liveClassId: liveClassId || null,
        title,
        description,
        chapter,
        topic,
        videoSource,
        videoUrl,
        storagePath,
        mediaFileId: mediaFileId || null,
        thumbnailUrl,
        thumbnailId: thumbnailId || null,
        durationSeconds,
        status,
        publishedAt: status === 'published' ? new Date() : null,
        resources: {
          create: resources.map((r) => ({
            academyId,
            title: r.title,
            resourceType: r.resourceType,
            url: r.url || null,
            mediaFileId: r.mediaFileId || null,
          })),
        },
      },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
        resources: true,
      },
    });

    if (status === 'published') {
      await this.dispatchBatchNotification(
        academyId,
        batchId,
        `New Lecture: ${title}`,
        `A new recorded lecture has been published for ${recordedClass.subject.name}.`,
      );
    }

    return this.enrichPlaybackUrls(recordedClass);
  }

  // ============================================================================
  // LIST RECORDED CLASSES
  // ============================================================================
  async findAll(
    academyId: string,
    user: any,
    query: QueryRecordedClassDto,
  ) {
    const {
      courseId,
      batchId,
      subjectId,
      teacherId,
      liveClassId,
      status,
      search,
      chapter,
      page = 1,
      limit = 20,
      view,
    } = query;

    const where: any = {
      academyId,
      deletedAt: null,
    };

    // Role scoping
    if (user.role === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId: user.id },
      });
      if (!student || student.academyId !== academyId) {
        throw new ForbiddenException('Student profile not found for this tenant.');
      }

      // Enforce student's enrolled course and batch
      where.courseId = student.courseId;
      where.batchId = student.batchId;
      // Students only see published recordings
      where.status = 'published';

      // Custom student view filters
      if (view === 'completed') {
        where.progress = {
          some: {
            studentId: student.id,
            completed: true,
          },
        };
      } else if (view === 'continue_watching') {
        where.progress = {
          some: {
            studentId: student.id,
            completed: false,
            lastPositionSeconds: { gt: 0 },
          },
        };
      }
    } else if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
      });
      if (!teacher) {
        return { data: [], meta: { total: 0, page, limit, totalPages: 0 } };
      }
      where.teacherId = teacher.id;
      if (status && status !== 'all') {
        where.status = status;
      }
    } else {
      // ACADEMY_ADMIN or SUPER_ADMIN
      if (teacherId) where.teacherId = teacherId;
      if (status && status !== 'all') {
        where.status = status;
      }
    }

    // Never allow students to override their enforced courseId / batchId filters
    if (user.role !== 'STUDENT') {
      if (courseId) where.courseId = courseId;
      if (batchId) where.batchId = batchId;
    }
    if (subjectId) where.subjectId = subjectId;
    if (liveClassId) where.liveClassId = liveClassId;
    if (chapter) where.chapter = { contains: chapter, mode: 'insensitive' };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { chapter: { contains: search, mode: 'insensitive' } },
        { topic: { contains: search, mode: 'insensitive' } },
        { subject: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      this.prisma.recordedClass.count({ where }),
      this.prisma.recordedClass.findMany({
        where,
        skip,
        take: limit,
        orderBy: view === 'recent' ? { publishedAt: 'desc' } : { createdAt: 'desc' },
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
          liveClass: {
            select: { id: true, title: true, scheduledStartTime: true, status: true },
          },
          resources: {
            where: { deletedAt: null },
            select: { id: true, title: true, resourceType: true, url: true },
          },
          ...(user.role === 'STUDENT'
            ? {
                progress: {
                  where: { student: { userId: user.id } },
                  take: 1,
                },
              }
            : {
                _count: {
                  select: { progress: true },
                },
              }),
        },
      }),
    ]);

    const enrichedItems = await Promise.all(
      items.map((item) => this.enrichPlaybackUrls(item)),
    );

    return {
      items: enrichedItems,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ============================================================================
  // GET RECORDED CLASS DETAILS
  // ============================================================================
  async findOne(academyId: string, user: any, id: string) {
    const recordedClass = await this.prisma.recordedClass.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
        liveClass: {
          select: { id: true, title: true, scheduledStartTime: true, status: true },
        },
        resources: {
          where: { deletedAt: null },
        },
      },
    });

    if (!recordedClass) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher || teacher.id !== recordedClass.teacherId) {
        throw new ForbiddenException(
          'Not authorized to access this lecture.',
        );
      }
    }

    // Role checks
    let studentProgress: any = null;
    if (user.role === 'STUDENT') {
      const student = await this.prisma.student.findUnique({
        where: { userId: user.id },
      });
      if (!student || student.academyId !== academyId) {
        throw new ForbiddenException('Unauthorized student profile.');
      }
      if (
        recordedClass.batchId !== student.batchId ||
        recordedClass.status !== 'published'
      ) {
        throw new ForbiddenException('You do not have access to this recorded lecture.');
      }

      studentProgress = await this.prisma.recordedClassProgress.findUnique({
        where: {
          uq_recorded_class_student_progress: {
            recordedClassId: id,
            studentId: student.id,
          },
        },
      });
    }

    const enriched = await this.enrichPlaybackUrls(recordedClass);
    return {
      ...enriched,
      studentProgress,
    };
  }

  // ============================================================================
  // UPDATE RECORDED CLASS
  // ============================================================================
  async update(
    academyId: string,
    user: any,
    id: string,
    dto: UpdateRecordedClassDto,
  ) {
    const existing = await this.prisma.recordedClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId: user.id },
      });
      if (!teacher || teacher.id !== existing.teacherId) {
        throw new ForbiddenException('You are not authorized to edit this recorded class.');
      }
    }

    // Validate hierarchy if Course/Batch/Subject/Teacher are being changed
    const courseId = dto.courseId || existing.courseId;
    const batchId = dto.batchId || existing.batchId;
    const subjectId = dto.subjectId || existing.subjectId;
    const teacherId = dto.teacherId || existing.teacherId;

    if (dto.courseId || dto.batchId || dto.subjectId || dto.teacherId) {
      await this.validateHierarchy(academyId, courseId, batchId, subjectId, teacherId);
    }

    const { resources, ...updateData } = dto;

    // Handle publishing status change
    let publishedAt = existing.publishedAt;
    if (dto.status === 'published' && existing.status !== 'published') {
      publishedAt = new Date();
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // If resources provided, replace or append
      if (resources && Array.isArray(resources)) {
        await tx.recordedClassResource.deleteMany({
          where: { recordedClassId: id },
        });

        await tx.recordedClassResource.createMany({
          data: resources.map((r) => ({
            academyId,
            recordedClassId: id,
            title: r.title,
            resourceType: r.resourceType,
            url: r.url || null,
            mediaFileId: r.mediaFileId || null,
          })),
        });
      }

      return tx.recordedClass.update({
        where: { id },
        data: {
          ...updateData,
          publishedAt,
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
          resources: { where: { deletedAt: null } },
        },
      });
    });

    if (dto.status === 'published' && existing.status !== 'published') {
      await this.dispatchBatchNotification(
        academyId,
        updated.batchId,
        `Lecture Published: ${updated.title}`,
        `A recorded lecture has been published for ${updated.subject.name}.`,
      );
    }

    return this.enrichPlaybackUrls(updated);
  }

  // ============================================================================
  // LIFECYCLE: PUBLISH
  // ============================================================================
  async publish(academyId: string, user: any, id: string) {
    const lecture = await this.prisma.recordedClass.findFirst({
      where: { id, academyId, deletedAt: null },
      include: { subject: true },
    });

    if (!lecture) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId: user.id },
      });
      if (!teacher || teacher.id !== lecture.teacherId) {
        throw new ForbiddenException('Not authorized to publish this lecture.');
      }
    }

    const updated = await this.prisma.recordedClass.update({
      where: { id },
      data: {
        status: 'published',
        publishedAt: new Date(),
      },
    });

    await this.dispatchBatchNotification(
      academyId,
      lecture.batchId,
      `Lecture Published: ${lecture.title}`,
      `New video lecture available in ${lecture.subject.name}.`,
    );

    return updated;
  }

  // ============================================================================
  // LIFECYCLE: UNPUBLISH
  // ============================================================================
  async unpublish(academyId: string, user: any, id: string) {
    const lecture = await this.prisma.recordedClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!lecture) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId: user.id },
      });
      if (!teacher || teacher.id !== lecture.teacherId) {
        throw new ForbiddenException('Not authorized to unpublish this lecture.');
      }
    }

    return this.prisma.recordedClass.update({
      where: { id },
      data: { status: 'unpublished' },
    });
  }

  // ============================================================================
  // LIFECYCLE: ARCHIVE
  // ============================================================================
  async archive(academyId: string, user: any, id: string) {
    const lecture = await this.prisma.recordedClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!lecture) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher || teacher.id !== lecture.teacherId) {
        throw new ForbiddenException('Not authorized to archive this lecture.');
      }
    }

    return this.prisma.recordedClass.update({
      where: { id },
      data: { status: 'archived' },
    });
  }

  // ============================================================================
  // DELETE (SOFT DELETE)
  // ============================================================================
  async remove(academyId: string, user: any, id: string) {
    const lecture = await this.prisma.recordedClass.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!lecture) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findUnique({
        where: { userId: user.id },
      });
      if (!teacher || teacher.id !== lecture.teacherId) {
        throw new ForbiddenException('Not authorized to delete this lecture.');
      }
    }

    return this.prisma.recordedClass.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ============================================================================
  // STUDENT WATCH PROGRESS
  // ============================================================================
  async updateProgress(
    academyId: string,
    user: any,
    recordedClassId: string,
    dto: UpdateProgressDto,
  ) {
    const student = await this.prisma.student.findUnique({
      where: { userId: user.id },
    });

    if (!student || student.academyId !== academyId) {
      throw new ForbiddenException('Unauthorized student account.');
    }

    const recordedClass = await this.prisma.recordedClass.findFirst({
      where: { id: recordedClassId, academyId, deletedAt: null },
    });

    if (!recordedClass) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (
      recordedClass.status !== 'published' ||
      (student.batchId && recordedClass.batchId !== student.batchId)
    ) {
      throw new ForbiddenException(
        'You are not authorized to record progress for this lecture.',
      );
    }

    const duration = recordedClass.durationSeconds || 1;
    let percentage = (Math.max(0, dto.watchedSeconds) / duration) * 100;
    if (percentage > 100) percentage = 100;

    // Compute completion server-side from actual watched percentage
    const shouldMarkCompleted = percentage >= 90;

    const progress = await this.prisma.recordedClassProgress.upsert({
      where: {
        uq_recorded_class_student_progress: {
          recordedClassId,
          studentId: student.id,
        },
      },
      create: {
        academyId,
        recordedClassId,
        studentId: student.id,
        lastPositionSeconds: dto.lastPositionSeconds,
        watchedSeconds: dto.watchedSeconds,
        progressPercentage: percentage,
        completed: shouldMarkCompleted,
        completedAt: shouldMarkCompleted ? new Date() : null,
        lastWatchedAt: new Date(),
      },
      update: {
        lastPositionSeconds: dto.lastPositionSeconds,
        watchedSeconds: Math.max(dto.watchedSeconds, 0),
        progressPercentage: percentage,
        completed: shouldMarkCompleted,
        completedAt: shouldMarkCompleted ? new Date() : undefined,
        lastWatchedAt: new Date(),
      },
    });

    return progress;
  }

  async getProgress(academyId: string, user: any, recordedClassId: string) {
    const student = await this.prisma.student.findUnique({
      where: { userId: user.id },
    });

    if (!student || student.academyId !== academyId) {
      throw new ForbiddenException('Unauthorized student account.');
    }

    return this.prisma.recordedClassProgress.findUnique({
      where: {
        uq_recorded_class_student_progress: {
          recordedClassId,
          studentId: student.id,
        },
      },
    });
  }

  // ============================================================================
  // ANALYTICS
  // ============================================================================
  async getAnalytics(academyId: string, user: any, id: string) {
    const recordedClass = await this.prisma.recordedClass.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        batch: {
          select: {
            id: true,
            name: true,
            students: {
              where: { deletedAt: null },
              select: { id: true },
            },
          },
        },
      },
    });

    if (!recordedClass) {
      throw new NotFoundException('Recorded class not found.');
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { userId: user.id, academyId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher || teacher.id !== recordedClass.teacherId) {
        throw new ForbiddenException(
          'Not authorized to view analytics for this lecture.',
        );
      }
    }

    const progressRecords = await this.prisma.recordedClassProgress.findMany({
      where: { recordedClassId: id, academyId, deletedAt: null },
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
    });

    const totalEnrolled = recordedClass.batch.students.length;
    const totalViews = progressRecords.length;
    const completedCount = progressRecords.filter((p) => p.completed).length;
    const incompleteCount = totalViews - completedCount;

    const totalPercentage = progressRecords.reduce(
      (sum, p) => sum + Number(p.progressPercentage),
      0,
    );
    const averageProgress = totalViews > 0 ? totalPercentage / totalViews : 0;

    return {
      recordedClassId: id,
      title: recordedClass.title,
      totalEnrolled,
      totalViews,
      completedCount,
      incompleteCount,
      completionRate: totalEnrolled > 0 ? (completedCount / totalEnrolled) * 100 : 0,
      averageProgress: Math.round(averageProgress * 100) / 100,
      studentBreakdown: progressRecords.map((p) => ({
        studentId: p.studentId,
        studentName: `${p.student.user.firstName} ${p.student.user.lastName}`,
        email: p.student.user.email,
        admissionNumber: p.student.admissionNumber,
        watchedSeconds: p.watchedSeconds,
        progressPercentage: p.progressPercentage,
        completed: p.completed,
        completedAt: p.completedAt,
        lastWatchedAt: p.lastWatchedAt,
      })),
    };
  }

  // ============================================================================
  // PRIVATE HELPERS
  // ============================================================================
  private async validateHierarchy(
    academyId: string,
    courseId: string,
    batchId: string,
    subjectId: string,
    teacherId: string,
  ) {
    const [course, batch, subject, teacher] = await Promise.all([
      this.prisma.course.findFirst({
        where: { id: courseId, academyId, deletedAt: null },
      }),
      this.prisma.batch.findFirst({
        where: { id: batchId, academyId, courseId, deletedAt: null },
      }),
      this.prisma.subject.findFirst({
        where: { id: subjectId, academyId, courseId, deletedAt: null },
      }),
      this.prisma.teacher.findFirst({
        where: { id: teacherId, academyId, deletedAt: null },
      }),
    ]);

    if (!course) {
      throw new BadRequestException('Selected course is invalid or does not belong to this academy.');
    }
    if (!batch) {
      throw new BadRequestException('Selected batch is invalid or does not belong to the chosen course.');
    }
    if (!subject) {
      throw new BadRequestException('Selected subject is invalid or does not belong to the chosen course.');
    }
    if (!teacher) {
      throw new BadRequestException('Selected teacher is invalid or does not belong to this academy.');
    }
  }

  private isAllowedTenantStoragePath(academyId: string, storagePath: string): boolean {
    if (!storagePath || storagePath.includes('..') || storagePath.includes('\\')) {
      return false;
    }
    const clean = storagePath.replace(/^\/+/, '').replace(/^study-materials\//, '');
    return (
      clean.startsWith(`academies/${academyId}/`) ||
      clean.startsWith(`${academyId}/`)
    );
  }

  private async enrichPlaybackUrls(recordedClass: any) {
    if (!recordedClass) return null;

    const academyId = recordedClass.academyId;
    let playbackUrl = recordedClass.videoUrl || null;
    let resolvedThumbnailUrl = recordedClass.thumbnailUrl || null;

    // Resolve storagePath only if scoped to this academy's storage prefix
    if (recordedClass.storagePath) {
      if (this.isAllowedTenantStoragePath(academyId, recordedClass.storagePath)) {
        playbackUrl = await this.recordingProvider.getPlaybackUrl(
          recordedClass.storagePath,
        );
      } else {
        playbackUrl = null;
      }
    } else if (playbackUrl && !playbackUrl.startsWith('http')) {
      if (this.isAllowedTenantStoragePath(academyId, playbackUrl)) {
        playbackUrl = await this.recordingProvider.getPlaybackUrl(playbackUrl);
      } else {
        playbackUrl = null;
      }
    }

    if (resolvedThumbnailUrl && !resolvedThumbnailUrl.startsWith('http')) {
      if (this.isAllowedTenantStoragePath(academyId, resolvedThumbnailUrl)) {
        resolvedThumbnailUrl = await this.recordingProvider.getThumbnail(
          resolvedThumbnailUrl,
        );
      } else {
        resolvedThumbnailUrl = null;
      }
    }

    // Resolve attached resources signed URLs (tenant-scoped only)
    let resources = recordedClass.resources;
    if (resources && Array.isArray(resources)) {
      resources = await Promise.all(
        resources.map(async (res: any) => {
          let resourceUrl = res.url;
          if (resourceUrl && !resourceUrl.startsWith('http')) {
            if (this.isAllowedTenantStoragePath(academyId, resourceUrl)) {
              resourceUrl = await this.recordingProvider.getPlaybackUrl(resourceUrl);
            } else {
              resourceUrl = null;
            }
          }
          return {
            ...res,
            url: resourceUrl,
          };
        }),
      );
    }

    return {
      ...recordedClass,
      playbackUrl,
      thumbnailUrl: resolvedThumbnailUrl,
      resources,
    };
  }

  private async dispatchBatchNotification(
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
      this.logger.warn(`Failed to dispatch batch notifications: ${err.message}`);
    }
  }
}
