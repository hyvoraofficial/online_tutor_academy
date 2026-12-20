import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../notification/dto/create-template.dto';
import { CreateQuestionDto, QuestionType } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { QueryQuestionDto } from './dto/query-question.dto';
import { CreateLiveExamDto } from './dto/create-live-exam.dto';
import { UpdateLiveExamDto } from './dto/update-live-exam.dto';
import { QueryLiveExamDto } from './dto/query-live-exam.dto';
import { AddQuestionToExamDto } from './dto/add-question.dto';
import { ReorderQuestionsDto } from './dto/reorder-questions.dto';
import { SaveAnswerDto } from './dto/save-answer.dto';
import { SaveBatchAnswersDto } from './dto/save-batch-answers.dto';
import { MarkReviewDto } from './dto/mark-review.dto';
import { QuerySubmissionsDto } from './dto/query-submissions.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class LiveExamService {
  private readonly logger = new Logger(LiveExamService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  // =========================================================================
  // HELPER: Resolve Student Profile
  // =========================================================================
  private async getStudentProfile(academyId: string, userId: string) {
    const student = await this.prisma.student.findFirst({
      where: {
        userId,
        academyId,
        deletedAt: null,
      },
      include: {
        batch: true,
        course: true,
      },
    });

    if (!student) {
      throw new ForbiddenException('Student profile not found or inactive for this tenant.');
    }
    return student;
  }

  // =========================================================================
  // HELPER: Resolve Teacher Profile
  // =========================================================================
  private async getTeacherProfile(academyId: string, userId: string) {
    const teacher = await this.prisma.teacher.findFirst({
      where: {
        userId,
        academyId,
        deletedAt: null,
      },
    });
    return teacher;
  }

  // =========================================================================
  // HELPER: Teacher Academic Scope Validation
  // =========================================================================
  private async validateTeacherScope(
    academyId: string,
    user: any,
    courseId?: string,
    subjectId?: string,
  ) {
    if (user.role === 'SUPER_ADMIN' || user.role === 'ACADEMY_ADMIN') {
      return true;
    }

    if (user.role === 'TEACHER') {
      const teacher = await this.getTeacherProfile(academyId, user.id);
      if (!teacher) {
        throw new ForbiddenException('Teacher profile not associated with this tenant.');
      }

      if (courseId && subjectId) {
        const hasAssignment = await this.prisma.teacherSubject.findFirst({
          where: {
            academyId,
            teacherId: teacher.id,
            courseId,
            subjectId,
            deletedAt: null,
          },
        });

        // If teacher is directly assigned or owns created materials
        if (!hasAssignment) {
          // Allow if teacher created it or has general subject assignment
          const subjectTeacher = await this.prisma.teacherSubject.findFirst({
            where: {
              academyId,
              teacherId: teacher.id,
              subjectId,
              deletedAt: null,
            },
          });
          if (!subjectTeacher) {
            throw new ForbiddenException('Teacher is not authorized for this Course/Subject.');
          }
        }
      }
      return true;
    }

    throw new ForbiddenException('Insufficient permissions.');
  }

  // =========================================================================
  // HELPER: Central Attempt State Machine Validator
  // =========================================================================
  private validateStateTransition(currentStatus: string, nextStatus: string): void {
    const allowedTransitions: Record<string, string[]> = {
      IN_PROGRESS: ['SUBMITTED', 'AUTO_SUBMITTED', 'CANCELLED'],
      SUBMITTED: [],
      AUTO_SUBMITTED: [],
      CANCELLED: [],
    };

    const allowed = allowedTransitions[currentStatus] || [];
    if (!allowed.includes(nextStatus)) {
      throw new ConflictException(
        `Invalid attempt state transition from ${currentStatus} to ${nextStatus}.`,
      );
    }
  }

  // =========================================================================
  // 1. QUESTION BANK: CREATE QUESTION
  // =========================================================================
  async createQuestion(academyId: string, user: any, dto: CreateQuestionDto) {
    await this.validateTeacherScope(academyId, user, dto.courseId, dto.subjectId);

    let teacherId: string | null = null;
    if (user.role === 'TEACHER') {
      const teacher = await this.getTeacherProfile(academyId, user.id);
      teacherId = teacher ? teacher.id : null;
    }

    // Validate course and subject exist within tenant
    const subject = await this.prisma.subject.findFirst({
      where: {
        id: dto.subjectId,
        courseId: dto.courseId,
        academyId,
        deletedAt: null,
      },
    });

    if (!subject) {
      throw new NotFoundException('Specified Subject or Course not found in this academy.');
    }

    return this.prisma.questionBankQuestion.create({
      data: {
        academyId,
        courseId: dto.courseId,
        subjectId: dto.subjectId,
        teacherId,
        questionText: dto.questionText,
        questionType: dto.questionType,
        marks: new Prisma.Decimal(dto.marks ?? 1.0),
        negativeMarks: new Prisma.Decimal(dto.negativeMarks ?? 0.0),
        explanation: dto.explanation || null,
        difficulty: dto.difficulty || 'MEDIUM',
        options: dto.options as any,
        correctAnswer: dto.correctAnswer as any,
        metadata: (dto.metadata || {}) as any,
      },
      include: {
        course: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
    });
  }

  // =========================================================================
  // 2. QUESTION BANK: LIST QUESTIONS
  // =========================================================================
  async findAllQuestions(academyId: string, user: any, query: QueryQuestionDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.QuestionBankQuestionWhereInput = {
      academyId,
      deletedAt: null,
      ...(query.courseId && { courseId: query.courseId }),
      ...(query.subjectId && { subjectId: query.subjectId }),
      ...(query.questionType && { questionType: query.questionType }),
      ...(query.difficulty && { difficulty: query.difficulty }),
      ...(query.search && {
        questionText: {
          contains: query.search,
          mode: 'insensitive',
        },
      }),
    };

    const [total, items] = await Promise.all([
      this.prisma.questionBankQuestion.count({ where }),
      this.prisma.questionBankQuestion.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          course: { select: { id: true, name: true, code: true } },
          subject: { select: { id: true, name: true, code: true } },
          teacher: {
            select: {
              id: true,
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
      }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // =========================================================================
  // 3. QUESTION BANK: GET SINGLE QUESTION
  // =========================================================================
  async findOneQuestion(academyId: string, user: any, id: string) {
    const question = await this.prisma.questionBankQuestion.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        course: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    if (!question) {
      throw new NotFoundException('Question not found in question bank.');
    }

    return question;
  }

  // =========================================================================
  // 4. QUESTION BANK: UPDATE QUESTION
  // =========================================================================
  async updateQuestion(academyId: string, user: any, id: string, dto: UpdateQuestionDto) {
    const question = await this.findOneQuestion(academyId, user, id);

    await this.validateTeacherScope(
      academyId,
      user,
      dto.courseId || question.courseId,
      dto.subjectId || question.subjectId,
    );

    // Guard: Prevent modifying core grading if mapped to an active/published Live Exam
    if (dto.questionType || dto.correctAnswer || dto.marks !== undefined) {
      const activeExamMapping = await this.prisma.liveExamQuestion.findFirst({
        where: {
          questionId: id,
          academyId,
          deletedAt: null,
          liveExam: {
            status: { in: ['LIVE', 'PUBLISHED'] },
            deletedAt: null,
          },
        },
        include: {
          liveExam: { select: { id: true, title: true, status: true } },
        },
      });

      if (activeExamMapping) {
        throw new BadRequestException(
          `Cannot alter core grading for question linked to active exam "${activeExamMapping.liveExam.title}".`,
        );
      }
    }

    return this.prisma.questionBankQuestion.update({
      where: { id },
      data: {
        ...(dto.courseId && { courseId: dto.courseId }),
        ...(dto.subjectId && { subjectId: dto.subjectId }),
        ...(dto.questionText !== undefined && { questionText: dto.questionText }),
        ...(dto.questionType && { questionType: dto.questionType }),
        ...(dto.marks !== undefined && { marks: new Prisma.Decimal(dto.marks) }),
        ...(dto.negativeMarks !== undefined && {
          negativeMarks: new Prisma.Decimal(dto.negativeMarks),
        }),
        ...(dto.explanation !== undefined && { explanation: dto.explanation }),
        ...(dto.difficulty && { difficulty: dto.difficulty }),
        ...(dto.options && { options: dto.options as any }),
        ...(dto.correctAnswer && { correctAnswer: dto.correctAnswer as any }),
        ...(dto.metadata && { metadata: dto.metadata as any }),
        updatedAt: new Date(),
      },
      include: {
        course: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
    });
  }

  // =========================================================================
  // 5. QUESTION BANK: DELETE QUESTION
  // =========================================================================
  async removeQuestion(academyId: string, user: any, id: string) {
    const question = await this.findOneQuestion(academyId, user, id);
    await this.validateTeacherScope(academyId, user, question.courseId, question.subjectId);

    const activeExamMapping = await this.prisma.liveExamQuestion.findFirst({
      where: {
        questionId: id,
        academyId,
        deletedAt: null,
        liveExam: {
          status: { in: ['LIVE', 'PUBLISHED'] },
          deletedAt: null,
        },
      },
      include: {
        liveExam: { select: { id: true, title: true } },
      },
    });

    if (activeExamMapping) {
      throw new BadRequestException(
        `Cannot delete question assigned to active exam "${activeExamMapping.liveExam.title}".`,
      );
    }

    await this.prisma.questionBankQuestion.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return { success: true, message: 'Question removed from question bank.' };
  }

  // =========================================================================
  // 6. LIVE EXAM: CREATE
  // =========================================================================
  async createLiveExam(academyId: string, user: any, dto: CreateLiveExamDto) {
    await this.validateTeacherScope(academyId, user, dto.courseId, dto.subjectId);

    let teacherId: string | null = null;
    if (user.role === 'TEACHER') {
      const teacher = await this.getTeacherProfile(academyId, user.id);
      teacherId = teacher ? teacher.id : null;
    }

    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);

    if (endAt <= startAt) {
      throw new BadRequestException('Exam end time must be after start time.');
    }

    // Verify batches belong to academy and course
    const batches = await this.prisma.batch.findMany({
      where: {
        id: { in: dto.batchIds },
        academyId,
        courseId: dto.courseId,
        deletedAt: null,
      },
    });

    if (batches.length !== dto.batchIds.length) {
      throw new BadRequestException('One or more selected batches are invalid for this course.');
    }

    return this.prisma.$transaction(async (tx) => {
      const exam = await tx.liveExam.create({
        data: {
          academyId,
          title: dto.title,
          description: dto.description || null,
          courseId: dto.courseId,
          subjectId: dto.subjectId,
          teacherId,
          durationMinutes: dto.durationMinutes,
          totalMarks: new Prisma.Decimal(0.0),
          passingMarks: new Prisma.Decimal(dto.passingMarks ?? 0.0),
          negativeMarkingEnabled: dto.negativeMarkingEnabled ?? false,
          defaultNegativeMarks: new Prisma.Decimal(dto.defaultNegativeMarks ?? 0.0),
          startAt,
          endAt,
          status: 'DRAFT',
          shuffleQuestions: dto.shuffleQuestions ?? false,
          shuffleOptions: dto.shuffleOptions ?? false,
          allowQuestionReview: dto.allowQuestionReview ?? true,
          maxAttempts: dto.maxAttempts ?? 1,
          showResultAfterSubmit: dto.showResultAfterSubmit ?? true,
          showCorrectAnswersAfterExam: dto.showCorrectAnswersAfterExam ?? true,
        },
      });

      // Create LiveExamBatch mappings
      await tx.liveExamBatch.createMany({
        data: dto.batchIds.map((batchId) => ({
          academyId,
          liveExamId: exam.id,
          batchId,
        })),
      });

      return tx.liveExam.findUnique({
        where: { id: exam.id },
        include: {
          course: { select: { id: true, name: true, code: true } },
          subject: { select: { id: true, name: true, code: true } },
          batches: {
            include: {
              batch: { select: { id: true, name: true, code: true } },
            },
          },
        },
      });
    });
  }

  // =========================================================================
  // 7. LIVE EXAM: FIND ALL
  // =========================================================================
  async findAllLiveExams(academyId: string, user: any, query: QueryLiveExamDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.LiveExamWhereInput = {
      academyId,
      deletedAt: null,
      ...(query.courseId && { courseId: query.courseId }),
      ...(query.subjectId && { subjectId: query.subjectId }),
      ...(query.status && { status: query.status }),
      ...(query.search && {
        title: {
          contains: query.search,
          mode: 'insensitive',
        },
      }),
    };

    if (query.batchId) {
      where.batches = {
        some: {
          batchId: query.batchId,
          deletedAt: null,
        },
      };
    }

    // Role-specific scoping
    if (user.role === 'STUDENT') {
      const student = await this.getStudentProfile(academyId, user.id);
      where.status = { in: ['PUBLISHED', 'LIVE', 'COMPLETED'] };
      where.batches = {
        some: {
          batchId: student.batchId,
          deletedAt: null,
        },
      };
    } else if (user.role === 'TEACHER') {
      const teacher = await this.getTeacherProfile(academyId, user.id);
      if (!teacher) {
        return { data: [], meta: { total: 0, page, limit, totalPages: 0 } };
      }
      // Teacher can see exams they created or assigned to their subjects
      const assignments = await this.prisma.teacherSubject.findMany({
        where: { academyId, teacherId: teacher.id, deletedAt: null },
        select: { courseId: true, subjectId: true },
      });

      const orConditions: Prisma.LiveExamWhereInput[] = [{ teacherId: teacher.id }];
      for (const a of assignments) {
        orConditions.push({ courseId: a.courseId, subjectId: a.subjectId });
      }
      where.OR = orConditions;
    }

    const [total, rawItems] = await Promise.all([
      this.prisma.liveExam.count({ where }),
      this.prisma.liveExam.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startAt: 'desc' },
        include: {
          course: { select: { id: true, name: true, code: true } },
          subject: { select: { id: true, name: true, code: true } },
          teacher: {
            select: {
              id: true,
              user: { select: { firstName: true, lastName: true } },
            },
          },
          batches: {
            where: { deletedAt: null },
            include: {
              batch: { select: { id: true, name: true, code: true } },
            },
          },
          _count: {
            select: {
              questions: { where: { deletedAt: null } },
              attempts: { where: { deletedAt: null } },
            },
          },
        },
      }),
    ]);

    // Format items with computed status based on current server time
    const now = new Date();
    const items = rawItems.map((exam) => {
      let dynamicStatus = exam.status;
      if (exam.status === 'PUBLISHED') {
        if (now >= exam.startAt && now <= exam.endAt) {
          dynamicStatus = 'LIVE';
        } else if (now > exam.endAt) {
          dynamicStatus = 'COMPLETED';
        }
      }

      return {
        ...exam,
        dynamicStatus,
        questionCount: exam._count.questions,
        submissionCount: exam._count.attempts,
      };
    });

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // =========================================================================
  // 8. LIVE EXAM: FIND ONE
  // =========================================================================
  async findOneLiveExam(academyId: string, user: any, id: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        course: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: {
          select: {
            id: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
        batches: {
          where: { deletedAt: null },
          include: {
            batch: { select: { id: true, name: true, code: true } },
          },
        },
        questions: {
          where: { deletedAt: null },
          orderBy: { questionOrder: 'asc' },
          include: {
            question: true,
          },
        },
        _count: {
          select: {
            attempts: { where: { deletedAt: null } },
          },
        },
      },
    });

    if (!exam) {
      throw new NotFoundException('Live exam not found.');
    }

    // Dynamic status calculation
    const now = new Date();
    let dynamicStatus = exam.status;
    if (exam.status === 'PUBLISHED') {
      if (now >= exam.startAt && now <= exam.endAt) {
        dynamicStatus = 'LIVE';
      } else if (now > exam.endAt) {
        dynamicStatus = 'COMPLETED';
      }
    }

    if (user.role === 'STUDENT') {
      const student = await this.getStudentProfile(academyId, user.id);
      const isEnrolled = exam.batches.some((b) => b.batchId === student.batchId);
      if (!isEnrolled) {
        throw new ForbiddenException('You are not assigned to this exam batch.');
      }

      // Check student attempt state
      const existingAttempts = await this.prisma.liveExamAttempt.findMany({
        where: {
          liveExamId: id,
          studentId: student.id,
          academyId,
          deletedAt: null,
        },
        orderBy: { attemptNumber: 'desc' },
      });

      // Sanitized view for student: strip questions content from overview endpoint
      return {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        course: exam.course,
        subject: exam.subject,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        negativeMarkingEnabled: exam.negativeMarkingEnabled,
        defaultNegativeMarks: exam.defaultNegativeMarks,
        startAt: exam.startAt,
        endAt: exam.endAt,
        status: exam.status,
        dynamicStatus,
        maxAttempts: exam.maxAttempts,
        allowQuestionReview: exam.allowQuestionReview,
        questionCount: exam.questions.length,
        attempts: existingAttempts.map((att) => ({
          id: att.id,
          attemptNumber: att.attemptNumber,
          startedAt: att.startedAt,
          expiresAt: att.expiresAt,
          submittedAt: att.submittedAt,
          status: att.status,
          score: exam.showResultAfterSubmit ? att.score : null,
        })),
      };
    }

    return {
      ...exam,
      dynamicStatus,
      questionCount: exam.questions.length,
      submissionCount: exam._count.attempts,
    };
  }

  // =========================================================================
  // 9. LIVE EXAM: UPDATE
  // =========================================================================
  async updateLiveExam(academyId: string, user: any, id: string, dto: UpdateLiveExamDto) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!exam) {
      throw new NotFoundException('Live exam not found.');
    }

    await this.validateTeacherScope(
      academyId,
      user,
      dto.courseId || exam.courseId,
      dto.subjectId || exam.subjectId,
    );

    if (exam.status === 'COMPLETED' || exam.status === 'ARCHIVED') {
      throw new BadRequestException('Cannot edit completed or archived exams.');
    }

    const effectiveCourseId = dto.courseId || exam.courseId;
    const effectiveStartAt = dto.startAt ? new Date(dto.startAt) : exam.startAt;
    const effectiveEndAt = dto.endAt ? new Date(dto.endAt) : exam.endAt;
    if (effectiveEndAt <= effectiveStartAt) {
      throw new BadRequestException('Exam end time must be after start time.');
    }

    if (dto.batchIds && dto.batchIds.length > 0) {
      const uniqueBatchIds = Array.from(new Set(dto.batchIds));
      const validBatches = await this.prisma.batch.findMany({
        where: {
          id: { in: uniqueBatchIds },
          academyId,
          courseId: effectiveCourseId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (validBatches.length !== uniqueBatchIds.length) {
        throw new BadRequestException(
          'One or more selected batches are invalid or do not belong to this academy/course.',
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.batchIds && dto.batchIds.length > 0) {
        const uniqueBatchIds = Array.from(new Set(dto.batchIds));
        // Replace batches
        await tx.liveExamBatch.deleteMany({
          where: { liveExamId: id, academyId },
        });

        await tx.liveExamBatch.createMany({
          data: uniqueBatchIds.map((batchId) => ({
            academyId,
            liveExamId: id,
            batchId,
          })),
        });
      }

      const updated = await tx.liveExam.update({
        where: { id },
        data: {
          ...(dto.title && { title: dto.title }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.courseId && { courseId: dto.courseId }),
          ...(dto.subjectId && { subjectId: dto.subjectId }),
          ...(dto.durationMinutes !== undefined && { durationMinutes: dto.durationMinutes }),
          ...(dto.passingMarks !== undefined && {
            passingMarks: new Prisma.Decimal(dto.passingMarks),
          }),
          ...(dto.negativeMarkingEnabled !== undefined && {
            negativeMarkingEnabled: dto.negativeMarkingEnabled,
          }),
          ...(dto.defaultNegativeMarks !== undefined && {
            defaultNegativeMarks: new Prisma.Decimal(dto.defaultNegativeMarks),
          }),
          ...(dto.startAt && { startAt: new Date(dto.startAt) }),
          ...(dto.endAt && { endAt: new Date(dto.endAt) }),
          ...(dto.shuffleQuestions !== undefined && {
            shuffleQuestions: dto.shuffleQuestions,
          }),
          ...(dto.shuffleOptions !== undefined && { shuffleOptions: dto.shuffleOptions }),
          ...(dto.allowQuestionReview !== undefined && {
            allowQuestionReview: dto.allowQuestionReview,
          }),
          ...(dto.maxAttempts !== undefined && { maxAttempts: dto.maxAttempts }),
          ...(dto.showResultAfterSubmit !== undefined && {
            showResultAfterSubmit: dto.showResultAfterSubmit,
          }),
          ...(dto.showCorrectAnswersAfterExam !== undefined && {
            showCorrectAnswersAfterExam: dto.showCorrectAnswersAfterExam,
          }),
          updatedAt: new Date(),
        },
        include: {
          course: { select: { id: true, name: true, code: true } },
          subject: { select: { id: true, name: true, code: true } },
          batches: {
            include: {
              batch: { select: { id: true, name: true, code: true } },
            },
          },
        },
      });

      return updated;
    });
  }

  // =========================================================================
  // 10. LIVE EXAM: PUBLISH
  // =========================================================================
  async publishLiveExam(academyId: string, user: any, id: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        questions: {
          where: { deletedAt: null },
          include: { question: true },
        },
        batches: {
          where: { deletedAt: null },
        },
      },
    });

    if (!exam) {
      throw new NotFoundException('Live exam not found.');
    }

    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    if (exam.questions.length === 0) {
      throw new BadRequestException('Cannot publish an exam with no questions. Please add questions first.');
    }

    if (exam.batches.length === 0) {
      throw new BadRequestException('Cannot publish an exam without assigning any batches.');
    }

    // Compute total marks from questions
    let totalMarks = 0;
    for (const q of exam.questions) {
      const marks = q.marksOverride !== null ? Number(q.marksOverride) : Number(q.question.marks);
      totalMarks += marks;
    }

    const updated = await this.prisma.liveExam.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        totalMarks: new Prisma.Decimal(totalMarks),
        updatedAt: new Date(),
      },
      include: {
        batches: {
          include: { batch: true },
        },
      },
    });

    // Notify enrolled students in assigned batches
    try {
      const batchIds = exam.batches.map((b) => b.batchId);
      const enrolledStudents = await this.prisma.student.findMany({
        where: {
          academyId,
          batchId: { in: batchIds },
          deletedAt: null,
        },
        select: { userId: true },
      });

      const userIds = [...new Set(enrolledStudents.map((s) => s.userId))];

      for (const uid of userIds) {
        await this.notificationService.sendDirect(academyId, {
          userId: uid,
          title: `New Online Exam: ${exam.title}`,
          message: `A new live exam "${exam.title}" has been published. Scheduled from ${new Date(exam.startAt).toLocaleString()} to ${new Date(exam.endAt).toLocaleString()}.`,
          type: NotificationType.IN_APP,
        });
      }
    } catch (e) {
      this.logger.warn(`Failed to dispatch exam publication notifications: ${e.message}`);
    }

    return updated;
  }

  // =========================================================================
  // 11. LIVE EXAM: CANCEL / COMPLETE / ARCHIVE / DELETE
  // =========================================================================
  async cancelLiveExam(academyId: string, user: any, id: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id, academyId, deletedAt: null },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    return this.prisma.liveExam.update({
      where: { id },
      data: { status: 'CANCELLED', updatedAt: new Date() },
    });
  }

  async completeLiveExam(academyId: string, user: any, id: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id, academyId, deletedAt: null },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    return this.prisma.liveExam.update({
      where: { id },
      data: { status: 'COMPLETED', updatedAt: new Date() },
    });
  }

  async archiveLiveExam(academyId: string, user: any, id: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id, academyId, deletedAt: null },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    return this.prisma.liveExam.update({
      where: { id },
      data: { status: 'ARCHIVED', updatedAt: new Date() },
    });
  }

  async removeLiveExam(academyId: string, user: any, id: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id, academyId, deletedAt: null },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    await this.prisma.liveExam.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return { success: true, message: 'Live exam deleted.' };
  }

  // =========================================================================
  // 12. EXAM QUESTIONS: ADD QUESTION TO EXAM
  // =========================================================================
  async addQuestionToExam(
    academyId: string,
    user: any,
    liveExamId: string,
    dto: AddQuestionToExamDto,
  ) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id: liveExamId, academyId, deletedAt: null },
      include: {
        questions: { where: { deletedAt: null } },
      },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    const question = await this.prisma.questionBankQuestion.findFirst({
      where: { id: dto.questionId, academyId, deletedAt: null },
    });
    if (!question) throw new NotFoundException('Question not found in question bank.');

    // Check if already mapped
    const existingMapping = exam.questions.find((q) => q.questionId === dto.questionId);
    if (existingMapping) {
      throw new ConflictException('Question is already added to this exam.');
    }

    const nextOrder = dto.questionOrder || exam.questions.length + 1;

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.liveExamQuestion.create({
        data: {
          academyId,
          liveExamId,
          questionId: dto.questionId,
          questionOrder: nextOrder,
          marksOverride:
            dto.marksOverride !== undefined ? new Prisma.Decimal(dto.marksOverride) : null,
          negativeMarksOverride:
            dto.negativeMarksOverride !== undefined
              ? new Prisma.Decimal(dto.negativeMarksOverride)
              : null,
          section: dto.section || null,
        },
        include: { question: true },
      });

      // Recalculate exam total marks
      const allQuestions = await tx.liveExamQuestion.findMany({
        where: { liveExamId, academyId, deletedAt: null },
        include: { question: true },
      });

      let newTotalMarks = 0;
      for (const q of allQuestions) {
        const marks = q.marksOverride !== null ? Number(q.marksOverride) : Number(q.question.marks);
        newTotalMarks += marks;
      }

      await tx.liveExam.update({
        where: { id: liveExamId },
        data: { totalMarks: new Prisma.Decimal(newTotalMarks) },
      });

      return created;
    });
  }

  // =========================================================================
  // 13. EXAM QUESTIONS: REORDER
  // =========================================================================
  async reorderQuestions(
    academyId: string,
    user: any,
    liveExamId: string,
    dto: ReorderQuestionsDto,
  ) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id: liveExamId, academyId, deletedAt: null },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    return this.prisma.$transaction(async (tx) => {
      for (const item of dto.orders) {
        await tx.liveExamQuestion.updateMany({
          where: {
            liveExamId,
            questionId: item.questionId,
            academyId,
          },
          data: {
            questionOrder: item.order,
          },
        });
      }
      return { success: true, message: 'Questions reordered successfully.' };
    });
  }

  // =========================================================================
  // 14. EXAM QUESTIONS: REMOVE FROM EXAM
  // =========================================================================
  async removeQuestionFromExam(
    academyId: string,
    user: any,
    liveExamId: string,
    questionId: string,
  ) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id: liveExamId, academyId, deletedAt: null },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    return this.prisma.$transaction(async (tx) => {
      await tx.liveExamQuestion.deleteMany({
        where: {
          liveExamId,
          questionId,
          academyId,
        },
      });

      // Recalculate exam total marks
      const allQuestions = await tx.liveExamQuestion.findMany({
        where: { liveExamId, academyId, deletedAt: null },
        include: { question: true },
      });

      let newTotalMarks = 0;
      for (const q of allQuestions) {
        const marks = q.marksOverride !== null ? Number(q.marksOverride) : Number(q.question.marks);
        newTotalMarks += marks;
      }

      await tx.liveExam.update({
        where: { id: liveExamId },
        data: { totalMarks: new Prisma.Decimal(newTotalMarks) },
      });

      return { success: true, message: 'Question removed from live exam.' };
    });
  }

  // =========================================================================
  // 15. STUDENT: GET UPCOMING / LIVE / COMPLETED EXAMS
  // =========================================================================
  async getStudentExamsByStatus(
    academyId: string,
    user: any,
    statusType: 'upcoming' | 'live' | 'completed',
  ) {
    const student = await this.getStudentProfile(academyId, user.id);
    const now = new Date();

    const where: Prisma.LiveExamWhereInput = {
      academyId,
      deletedAt: null,
      status: { in: ['PUBLISHED', 'LIVE', 'COMPLETED'] },
      batches: {
        some: {
          batchId: student.batchId,
          deletedAt: null,
        },
      },
    };

    if (statusType === 'upcoming') {
      where.startAt = { gt: now };
      where.status = { in: ['PUBLISHED', 'LIVE'] };
    } else if (statusType === 'live') {
      where.startAt = { lte: now };
      where.endAt = { gte: now };
      where.status = { in: ['PUBLISHED', 'LIVE'] };
    } else if (statusType === 'completed') {
      where.OR = [
        { endAt: { lt: now } },
        { status: 'COMPLETED' },
        {
          attempts: {
            some: {
              studentId: student.id,
              status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
            },
          },
        },
      ];
    }

    const exams = await this.prisma.liveExam.findMany({
      where,
      orderBy: { startAt: statusType === 'completed' ? 'desc' : 'asc' },
      include: {
        course: { select: { id: true, name: true, code: true } },
        subject: { select: { id: true, name: true, code: true } },
        attempts: {
          where: { studentId: student.id, deletedAt: null },
          orderBy: { attemptNumber: 'desc' },
        },
        _count: {
          select: { questions: { where: { deletedAt: null } } },
        },
      },
    });

    return exams.map((exam) => {
      let dynamicStatus = exam.status;
      if (exam.status === 'PUBLISHED') {
        if (now >= exam.startAt && now <= exam.endAt) {
          dynamicStatus = 'LIVE';
        } else if (now > exam.endAt) {
          dynamicStatus = 'COMPLETED';
        }
      }

      const userAttempts = exam.attempts.map((att) => ({
        id: att.id,
        attemptNumber: att.attemptNumber,
        startedAt: att.startedAt,
        expiresAt: att.expiresAt,
        submittedAt: att.submittedAt,
        status: att.status,
        score: exam.showResultAfterSubmit ? att.score : null,
      }));

      const activeAttempt = userAttempts.find((a) => a.status === 'IN_PROGRESS');

      return {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        course: exam.course,
        subject: exam.subject,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        negativeMarkingEnabled: exam.negativeMarkingEnabled,
        startAt: exam.startAt,
        endAt: exam.endAt,
        status: exam.status,
        dynamicStatus,
        maxAttempts: exam.maxAttempts,
        questionCount: exam._count.questions,
        attempts: userAttempts,
        activeAttemptId: activeAttempt ? activeAttempt.id : null,
      };
    });
  }

  // =========================================================================
  // 16. STUDENT: START EXAM (CBT ATTEMPT INITIATION)
  // =========================================================================
  async startExamAttempt(academyId: string, user: any, liveExamId: string) {
    const student = await this.getStudentProfile(academyId, user.id);
    const now = new Date();

    const exam = await this.prisma.liveExam.findFirst({
      where: {
        id: liveExamId,
        academyId,
        deletedAt: null,
      },
      include: {
        batches: { where: { deletedAt: null } },
        questions: {
          where: { deletedAt: null },
          orderBy: { questionOrder: 'asc' },
          include: { question: true },
        },
      },
    });

    if (!exam) {
      throw new NotFoundException('Live exam not found.');
    }

    if (exam.status !== 'PUBLISHED' && exam.status !== 'LIVE') {
      throw new ForbiddenException('This exam is not currently available for attempts.');
    }

    // Verify batch assignment
    const isEnrolled = exam.batches.some((b) => b.batchId === student.batchId);
    if (!isEnrolled) {
      throw new ForbiddenException('You are not enrolled in an authorized batch for this exam.');
    }

    // Check Server Time Window
    if (now < exam.startAt) {
      throw new ForbiddenException(
        `Exam has not started yet. Exam opens at ${new Date(exam.startAt).toLocaleString()}`,
      );
    }
    if (now > exam.endAt) {
      throw new ForbiddenException('Exam window has closed. New attempts cannot be started.');
    }

    if (exam.questions.length === 0) {
      throw new BadRequestException('Exam has no questions configured.');
    }

    // Acquire transaction-scoped advisory lock per (exam, student) to prevent concurrent duplicate attempts
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext(${`${liveExamId}:${student.id}`}))
      `;

      // Check existing attempts under lock
      const existingAttempts = await tx.liveExamAttempt.findMany({
        where: {
          liveExamId,
          studentId: student.id,
          academyId,
          deletedAt: null,
        },
        orderBy: { attemptNumber: 'desc' },
        include: {
          answers: { where: { deletedAt: null } },
        },
      });

      // Check for an active IN_PROGRESS attempt
      const activeAttempt = existingAttempts.find((a) => a.status === 'IN_PROGRESS');
      let autoSubmittedExpired = false;
      if (activeAttempt) {
        if (now > activeAttempt.expiresAt) {
          await this.internalSubmitAttempt(activeAttempt.id, 'AUTO_SUBMITTED');
          autoSubmittedExpired = true;
        } else {
          return this.formatActiveAttemptPayload(exam, activeAttempt);
        }
      }

      // Check max attempts (include any attempt auto-submitted right above)
      const completedAttemptsCount =
        existingAttempts.filter(
          (a) => a.status === 'SUBMITTED' || a.status === 'AUTO_SUBMITTED',
        ).length + (autoSubmittedExpired ? 1 : 0);

      if (completedAttemptsCount >= exam.maxAttempts) {
        throw new ForbiddenException(
          `Maximum allowed attempts (${exam.maxAttempts}) reached for this exam.`,
        );
      }

      // Calculate server authoritative expiresAt
      const durationMs = exam.durationMinutes * 60 * 1000;
      const computedExpiry = new Date(now.getTime() + durationMs);
      const expiresAt = computedExpiry > exam.endAt ? exam.endAt : computedExpiry;

      // Generate randomized question order once
      let questionIds = exam.questions.map((q) => q.questionId);
      if (exam.shuffleQuestions) {
        questionIds = this.shuffleArray([...questionIds]);
      }

      // Generate randomized option order per question once
      const optionOrderMap: Record<string, string[]> = {};
      for (const q of exam.questions) {
        const rawOptions = (q.question.options as Array<{ id: string; text: string }>) || [];
        let optIds = rawOptions.map((o) => o.id);
        if (exam.shuffleOptions) {
          optIds = this.shuffleArray([...optIds]);
        }
        optionOrderMap[q.questionId] = optIds;
      }

      // Build frozen immutable question snapshots for this attempt session
      const questionSnapshots = exam.questions.map((eq) => {
        const q = eq.question;
        const marks = eq.marksOverride !== null ? Number(eq.marksOverride) : Number(q.marks);
        const negMarks =
          eq.negativeMarksOverride !== null
            ? Number(eq.negativeMarksOverride)
            : exam.negativeMarkingEnabled
              ? Number(exam.defaultNegativeMarks || q.negativeMarks)
              : 0;
        return {
          questionId: q.id,
          questionText: q.questionText,
          questionType: q.questionType,
          marks,
          negativeMarks: negMarks,
          correctAnswer: q.correctAnswer,
          options: q.options,
          section: eq.section || 'General',
        };
      });

      const nextAttemptNumber = existingAttempts.length + 1;

      const newAttempt = await tx.liveExamAttempt.create({
        data: {
          academyId,
          liveExamId,
          studentId: student.id,
          attemptNumber: nextAttemptNumber,
          startedAt: now,
          expiresAt,
          status: 'IN_PROGRESS',
          totalMarks: exam.totalMarks,
          questionOrder: questionIds as any,
          optionOrder: optionOrderMap as any,
          questionSnapshots: questionSnapshots as any,
        },
        include: {
          answers: true,
        },
      });

      this.logger.log(
        `Attempt initiated [attemptId: ${newAttempt.id}, studentId: ${student.id}, examId: ${liveExamId}]`,
      );

      return this.formatActiveAttemptPayload(exam, newAttempt);
    });
  }

  // =========================================================================
  // HELPER: Shuffle Array Utility
  // =========================================================================
  private shuffleArray<T>(array: T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // =========================================================================
  // HELPER: Format Sanitized Attempt Payload (NO CORRECT ANSWERS)
  // =========================================================================
  private formatActiveAttemptPayload(exam: any, attempt: any) {
    const questionOrder: string[] = (attempt.questionOrder as string[]) || [];
    const optionOrderMap: Record<string, string[]> = (attempt.optionOrder as Record<string, string[]>) || {};

    // Map questions keyed by id for fast lookup
    const questionMap = new Map<string, any>();
    for (const eq of exam.questions) {
      const q = eq.question;
      const marks = eq.marksOverride !== null ? Number(eq.marksOverride) : Number(q.marks);
      const negMarks =
        eq.negativeMarksOverride !== null
          ? Number(eq.negativeMarksOverride)
          : exam.negativeMarkingEnabled
            ? Number(exam.defaultNegativeMarks || q.negativeMarks)
            : 0;

      // Sanitize options based on persisted option order
      const rawOptions: Array<{ id: string; text: string }> = (q.options as any) || [];
      const optionLookup = new Map(rawOptions.map((opt) => [opt.id, opt.text]));
      const orderedOptIds = optionOrderMap[q.id] || rawOptions.map((o) => o.id);

      const sanitizedOptions = orderedOptIds
        .filter((oid) => optionLookup.has(oid))
        .map((oid) => ({
          id: oid,
          text: optionLookup.get(oid),
        }));

      questionMap.set(q.id, {
        id: q.id,
        questionText: q.questionText,
        questionType: q.questionType,
        marks,
        negativeMarks: negMarks,
        difficulty: q.difficulty,
        section: eq.section || 'General',
        options: sanitizedOptions,
        // STRICT SECURITY: DO NOT INCLUDE correctAnswer, explanation, metadata
      });
    }

    // Assemble questions strictly in persisted attempt order
    const orderedQuestions = questionOrder
      .filter((qid) => questionMap.has(qid))
      .map((qid) => questionMap.get(qid));

    // Map existing answers
    const answersMap: Record<string, any> = {};
    for (const ans of attempt.answers || []) {
      answersMap[ans.questionId] = {
        selectedOptionIds: ans.selectedOptionIds || [],
        numericalAnswer: ans.numericalAnswer ? Number(ans.numericalAnswer) : null,
        textAnswer: ans.textAnswer || null,
        markedForReview: ans.markedForReview || false,
        answeredAt: ans.answeredAt,
      };
    }

    return {
      attemptId: attempt.id,
      liveExamId: exam.id,
      title: exam.title,
      description: exam.description,
      durationMinutes: exam.durationMinutes,
      totalMarks: exam.totalMarks,
      serverTime: new Date().toISOString(),
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      status: attempt.status,
      allowQuestionReview: exam.allowQuestionReview,
      shuffleQuestions: exam.shuffleQuestions,
      shuffleOptions: exam.shuffleOptions,
      questions: orderedQuestions,
      answers: answersMap,
      tabSwitchCount: attempt.tabSwitchCount,
    };
  }

  // =========================================================================
  // 17. STUDENT: GET ATTEMPT STATE (ON REFRESH / RECONNECT)
  // =========================================================================
  async getAttemptState(academyId: string, user: any, liveExamId: string, attemptId: string) {
    const student = await this.getStudentProfile(academyId, user.id);
    const now = new Date();

    const attempt = await this.prisma.liveExamAttempt.findFirst({
      where: {
        id: attemptId,
        liveExamId,
        studentId: student.id,
        academyId,
        deletedAt: null,
      },
      include: {
        answers: { where: { deletedAt: null } },
      },
    });

    if (!attempt) {
      throw new NotFoundException('Exam attempt not found.');
    }

    const exam = await this.prisma.liveExam.findFirst({
      where: { id: liveExamId, academyId, deletedAt: null },
      include: {
        questions: {
          where: { deletedAt: null },
          include: { question: true },
        },
      },
    });

    if (!exam) {
      throw new NotFoundException('Live exam not found.');
    }

    // Check server timer expiry
    if (attempt.status === 'IN_PROGRESS' && now > attempt.expiresAt) {
      await this.internalSubmitAttempt(attempt.id, 'AUTO_SUBMITTED');
      // Fetch updated status
      const updatedAttempt = await this.prisma.liveExamAttempt.findUnique({
        where: { id: attemptId },
      });
      return {
        isExpired: true,
        attemptId: attempt.id,
        status: updatedAttempt?.status || 'AUTO_SUBMITTED',
        message: 'Your exam time has expired and the attempt has been automatically submitted.',
      };
    }

    if (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
      return {
        isExpired: true,
        attemptId: attempt.id,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        score: exam.showResultAfterSubmit ? attempt.score : null,
        message: 'This attempt has already been submitted.',
      };
    }

    return this.formatActiveAttemptPayload(exam, attempt);
  }

  // =========================================================================
  // 18. STUDENT: SAVE ANSWER (PERSISTENCE)
  // =========================================================================
  async saveAnswer(
    academyId: string,
    user: any,
    liveExamId: string,
    attemptId: string,
    dto: SaveAnswerDto,
  ) {
    const student = await this.getStudentProfile(academyId, user.id);
    const now = new Date();

    const attempt = await this.prisma.liveExamAttempt.findFirst({
      where: {
        id: attemptId,
        liveExamId,
        studentId: student.id,
        academyId,
        deletedAt: null,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Exam attempt not found.');
    }

    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Cannot save answer for a submitted or closed attempt.');
    }

    // Server-Authoritative Timer Check
    if (now > attempt.expiresAt) {
      await this.internalSubmitAttempt(attempt.id, 'AUTO_SUBMITTED');
      throw new BadRequestException(
        'Exam time has expired. Your attempt has been automatically submitted.',
      );
    }

    // Verify question is part of this attempt
    const questionOrder: string[] = (attempt.questionOrder as string[]) || [];
    if (!questionOrder.includes(dto.questionId)) {
      throw new BadRequestException('Question does not belong to this exam attempt.');
    }

    // Upsert answer
    const saved = await this.prisma.liveExamAnswer.upsert({
      where: {
        uq_live_exam_attempt_answer: {
          attemptId,
          questionId: dto.questionId,
        },
      },
      create: {
        academyId,
        attemptId,
        questionId: dto.questionId,
        selectedOptionIds: (dto.selectedOptionIds || []) as any,
        numericalAnswer:
          dto.numericalAnswer !== undefined ? new Prisma.Decimal(dto.numericalAnswer) : null,
        textAnswer: dto.textAnswer || null,
        markedForReview: dto.markedForReview ?? false,
        answeredAt: now,
      },
      update: {
        selectedOptionIds:
          dto.selectedOptionIds !== undefined ? (dto.selectedOptionIds as any) : undefined,
        numericalAnswer:
          dto.numericalAnswer !== undefined ? new Prisma.Decimal(dto.numericalAnswer) : undefined,
        textAnswer: dto.textAnswer !== undefined ? dto.textAnswer : undefined,
        markedForReview:
          dto.markedForReview !== undefined ? dto.markedForReview : undefined,
        answeredAt: now,
        updatedAt: now,
      },
    });

    return {
      success: true,
      questionId: dto.questionId,
      markedForReview: saved.markedForReview,
      savedAt: saved.updatedAt,
    };
  }

  // =========================================================================
  // 18B. STUDENT: BATCH PERSIST ANSWERS (HIGH CONCURRENCY FLUSH)
  // =========================================================================
  async saveAnswersBatch(
    academyId: string,
    user: any,
    liveExamId: string,
    attemptId: string,
    dto: SaveBatchAnswersDto,
  ) {
    if (!dto.answers || !Array.isArray(dto.answers) || dto.answers.length === 0) {
      throw new BadRequestException('At least one answer must be provided.');
    }
    if (dto.answers.length > 100) {
      throw new BadRequestException('Batch size cannot exceed 100 answers at once.');
    }

    const student = await this.getStudentProfile(academyId, user.id);
    const now = new Date();

    const attempt = await this.prisma.liveExamAttempt.findFirst({
      where: {
        id: attemptId,
        liveExamId,
        studentId: student.id,
        academyId,
        deletedAt: null,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Exam attempt not found.');
    }

    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Cannot save answers for a submitted or closed attempt.');
    }

    // Server-Authoritative Timer Check
    if (now > attempt.expiresAt) {
      await this.internalSubmitAttempt(attempt.id, 'AUTO_SUBMITTED');
      throw new BadRequestException(
        'Exam time has expired. Your attempt has been automatically submitted.',
      );
    }

    const allowedQuestionIds: string[] = (attempt.questionOrder as string[]) || [];
    const validAnswers = dto.answers.filter((a) => allowedQuestionIds.includes(a.questionId));

    if (validAnswers.length === 0) {
      return { success: true, savedCount: 0 };
    }

    await this.prisma.$transaction(async (tx) => {
      for (const ans of validAnswers) {
        await tx.liveExamAnswer.upsert({
          where: {
            uq_live_exam_attempt_answer: {
              attemptId,
              questionId: ans.questionId,
            },
          },
          create: {
            academyId,
            attemptId,
            questionId: ans.questionId,
            selectedOptionIds: (ans.selectedOptionIds || []) as any,
            numericalAnswer:
              ans.numericalAnswer !== undefined && ans.numericalAnswer !== null
                ? new Prisma.Decimal(ans.numericalAnswer)
                : null,
            textAnswer: ans.textAnswer || null,
            markedForReview: ans.markedForReview ?? false,
            answeredAt: now,
          },
          update: {
            selectedOptionIds:
              ans.selectedOptionIds !== undefined ? (ans.selectedOptionIds as any) : undefined,
            numericalAnswer:
              ans.numericalAnswer !== undefined && ans.numericalAnswer !== null
                ? new Prisma.Decimal(ans.numericalAnswer)
                : ans.numericalAnswer === null
                  ? null
                  : undefined,
            textAnswer: ans.textAnswer !== undefined ? ans.textAnswer : undefined,
            markedForReview:
              ans.markedForReview !== undefined ? ans.markedForReview : undefined,
            answeredAt: now,
            updatedAt: now,
          },
        });
      }
    });

    return { success: true, savedCount: validAnswers.length };
  }

  // =========================================================================
  // 19. STUDENT: MARK / UNMARK FOR REVIEW
  // =========================================================================
  async markReview(
    academyId: string,
    user: any,
    liveExamId: string,
    attemptId: string,
    dto: MarkReviewDto,
  ) {
    const student = await this.getStudentProfile(academyId, user.id);
    const now = new Date();

    const attempt = await this.prisma.liveExamAttempt.findFirst({
      where: {
        id: attemptId,
        liveExamId,
        studentId: student.id,
        academyId,
        deletedAt: null,
      },
    });

    if (!attempt) throw new NotFoundException('Attempt not found.');
    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Cannot mark review on submitted attempt.');
    }

    if (now > attempt.expiresAt) {
      await this.internalSubmitAttempt(attempt.id, 'AUTO_SUBMITTED');
      throw new BadRequestException('Exam time expired.');
    }

    await this.prisma.liveExamAnswer.upsert({
      where: {
        uq_live_exam_attempt_answer: {
          attemptId,
          questionId: dto.questionId,
        },
      },
      create: {
        academyId,
        attemptId,
        questionId: dto.questionId,
        selectedOptionIds: [] as any,
        markedForReview: dto.markedForReview,
        answeredAt: now,
      },
      update: {
        markedForReview: dto.markedForReview,
        updatedAt: now,
      },
    });

    return { success: true, questionId: dto.questionId, markedForReview: dto.markedForReview };
  }

  // =========================================================================
  // 20. STUDENT: LOG TAB SWITCH
  // =========================================================================
  async logTabSwitch(academyId: string, user: any, liveExamId: string, attemptId: string) {
    const student = await this.getStudentProfile(academyId, user.id);

    const attempt = await this.prisma.liveExamAttempt.findFirst({
      where: {
        id: attemptId,
        liveExamId,
        studentId: student.id,
        academyId,
        deletedAt: null,
      },
    });

    if (!attempt) throw new NotFoundException('Attempt not found.');

    if (attempt.status === 'IN_PROGRESS') {
      const updated = await this.prisma.liveExamAttempt.update({
        where: { id: attemptId },
        data: {
          tabSwitchCount: { increment: 1 },
          updatedAt: new Date(),
        },
        select: { tabSwitchCount: true },
      });
      return { success: true, tabSwitchCount: updated.tabSwitchCount };
    }

    return { success: true, tabSwitchCount: attempt.tabSwitchCount };
  }

  // =========================================================================
  // 21. STUDENT: SUBMIT EXAM (IDEMPOTENT & TRANSACTIONAL GRADING)
  // =========================================================================
  async submitExamAttempt(academyId: string, user: any, liveExamId: string, attemptId: string) {
    const student = await this.getStudentProfile(academyId, user.id);

    const attempt = await this.prisma.liveExamAttempt.findFirst({
      where: {
        id: attemptId,
        liveExamId,
        studentId: student.id,
        academyId,
        deletedAt: null,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Exam attempt not found.');
    }

    // Idempotency: If already submitted, return the calculated result safely
    if (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
      return this.getAttemptResult(academyId, user, liveExamId, attemptId);
    }

    const now = new Date();
    const finalStatus = now > attempt.expiresAt ? 'AUTO_SUBMITTED' : 'SUBMITTED';

    await this.internalSubmitAttempt(attemptId, finalStatus);
    return this.getAttemptResult(academyId, user, liveExamId, attemptId);
  }

  // =========================================================================
  // INTERNAL GRADING ENGINE (SERVER AUTHORITATIVE)
  // =========================================================================
  private async internalSubmitAttempt(
    attemptId: string,
    submissionStatus: 'SUBMITTED' | 'AUTO_SUBMITTED',
  ) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.liveExamAttempt.findUnique({
        where: { id: attemptId },
        include: {
          answers: { where: { deletedAt: null } },
        },
      });

      if (!attempt) {
        throw new NotFoundException('Exam attempt not found.');
      }

      // Idempotency: If already submitted or auto-submitted, return immediately
      if (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
        return attempt;
      }

      // Enforce valid state machine transition
      this.validateStateTransition(attempt.status, submissionStatus);

      // Atomically claim the transition from IN_PROGRESS to prevent concurrent double-submit races
      const claim = await tx.liveExamAttempt.updateMany({
        where: { id: attemptId, status: 'IN_PROGRESS' },
        data: { status: submissionStatus },
      });
      if (claim.count === 0) {
        return tx.liveExamAttempt.findUnique({ where: { id: attemptId } });
      }

      // Fetch grading questions: prefer immutable attempt snapshots
      let questionItems: Array<{
        questionId: string;
        questionType: QuestionType;
        marks: number;
        negativeMarks: number;
        correctAnswer: any;
      }> = [];

      const snapshots = (attempt.questionSnapshots as any[]) || [];
      if (Array.isArray(snapshots) && snapshots.length > 0) {
        questionItems = snapshots.map((s) => ({
          questionId: s.questionId,
          questionType: s.questionType as QuestionType,
          marks: Number(s.marks),
          negativeMarks: Number(s.negativeMarks),
          correctAnswer: s.correctAnswer,
        }));
      } else {
        // Fallback for legacy attempts created prior to snapshotting
        const exam = await tx.liveExam.findUnique({
          where: { id: attempt.liveExamId },
          include: {
            questions: {
              where: { deletedAt: null },
              include: { question: true },
            },
          },
        });
        if (exam) {
          questionItems = exam.questions.map((eq) => ({
            questionId: eq.question.id,
            questionType: eq.question.questionType as QuestionType,
            marks: eq.marksOverride !== null ? Number(eq.marksOverride) : Number(eq.question.marks),
            negativeMarks:
              eq.negativeMarksOverride !== null
                ? Number(eq.negativeMarksOverride)
                : exam.negativeMarkingEnabled
                  ? Number(exam.defaultNegativeMarks || eq.question.negativeMarks)
                  : 0,
            correctAnswer: eq.question.correctAnswer,
          }));
        }
      }

      const answersMap = new Map(attempt.answers.map((a) => [a.questionId, a]));

      let totalScore = 0;
      let totalExamMarks = 0;
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      const answerUpdates: Array<{ id: string; isCorrect: boolean | null; marksAwarded: number }> = [];

      for (const q of questionItems) {
        const marks = q.marks;
        const negMarks = q.negativeMarks;
        totalExamMarks += marks;

        const studentAns = answersMap.get(q.questionId);
        const correctAnsObj = (q.correctAnswer as Record<string, any>) || {};

        let isCorrect: boolean | null = false;
        let isAnswered = false;
        let marksAwarded = 0;

        if (q.questionType === QuestionType.SINGLE_CHOICE || q.questionType === QuestionType.TRUE_FALSE) {
          const selected = studentAns?.selectedOptionIds as string[] | undefined;
          const correctSelected = correctAnsObj.selectedOptionIds as string[] | undefined;

          if (selected && selected.length > 0) {
            isAnswered = true;
            if (correctSelected && correctSelected.length > 0 && selected[0] === correctSelected[0]) {
              isCorrect = true;
              marksAwarded = marks;
            } else {
              isCorrect = false;
              marksAwarded = -negMarks;
            }
          }
        } else if (q.questionType === QuestionType.MULTIPLE_CHOICE) {
          const selected = ((studentAns?.selectedOptionIds as string[]) || []).slice().sort();
          const correctSelected = ((correctAnsObj.selectedOptionIds as string[]) || []).slice().sort();

          if (selected.length > 0) {
            isAnswered = true;
            const isMatch =
              selected.length === correctSelected.length &&
              selected.every((val, idx) => val === correctSelected[idx]);

            if (isMatch) {
              isCorrect = true;
              marksAwarded = marks;
            } else {
              isCorrect = false;
              marksAwarded = -negMarks;
            }
          }
        } else if (q.questionType === QuestionType.NUMERICAL) {
          const ansNum = studentAns?.numericalAnswer ? Number(studentAns.numericalAnswer) : null;
          const targetNum = correctAnsObj.numericalValue !== undefined ? Number(correctAnsObj.numericalValue) : null;
          const tolerance = correctAnsObj.tolerance !== undefined ? Number(correctAnsObj.tolerance) : 0.0001;

          if (ansNum !== null && !isNaN(ansNum)) {
            isAnswered = true;
            if (targetNum !== null && Math.abs(ansNum - targetNum) <= tolerance) {
              isCorrect = true;
              marksAwarded = marks;
            } else {
              isCorrect = false;
              marksAwarded = -negMarks;
            }
          }
        } else if (q.questionType === QuestionType.SHORT_ANSWER) {
          const text = studentAns?.textAnswer?.trim();
          if (text && text.length > 0) {
            isAnswered = true;
            isCorrect = null;
            marksAwarded = 0;
          }
        }

        if (!isAnswered) {
          unansweredCount++;
          marksAwarded = 0;
          isCorrect = false;
        } else if (isCorrect === true) {
          correctCount++;
          totalScore += marksAwarded;
        } else if (isCorrect === false) {
          incorrectCount++;
          totalScore += marksAwarded;
        }

        if (studentAns) {
          answerUpdates.push({
            id: studentAns.id,
            isCorrect,
            marksAwarded,
          });
        }
      }

      // Parallel batch write for answer evaluation records
      await Promise.all(
        answerUpdates.map((u) =>
          tx.liveExamAnswer.update({
            where: { id: u.id },
            data: {
              isCorrect: u.isCorrect,
              marksAwarded: new Prisma.Decimal(u.marksAwarded),
              updatedAt: new Date(),
            },
          }),
        ),
      );

      // Clamp total score: cannot be less than 0
      const clampedScore = Math.max(0, Math.min(totalScore, totalExamMarks));

      const updatedAttempt = await tx.liveExamAttempt.update({
        where: { id: attemptId },
        data: {
          status: submissionStatus,
          submittedAt: new Date(),
          score: new Prisma.Decimal(clampedScore),
          totalMarks: new Prisma.Decimal(totalExamMarks),
          correctCount,
          incorrectCount,
          unansweredCount,
          updatedAt: new Date(),
        },
      });

      this.logger.log(
        `Attempt submitted [attemptId: ${attemptId}, status: ${submissionStatus}, score: ${clampedScore}/${totalExamMarks}]`,
      );

      return updatedAttempt;
    });
  }

  // =========================================================================
  // 22. STUDENT / TEACHER: GET ATTEMPT RESULT & REVIEW
  // =========================================================================
  async getAttemptResult(academyId: string, user: any, liveExamId: string, attemptId: string) {
    const attempt = await this.prisma.liveExamAttempt.findFirst({
      where: { id: attemptId, liveExamId, academyId, deletedAt: null },
      include: {
        student: {
          include: {
            user: { select: { firstName: true, lastName: true, email: true } },
            batch: { select: { id: true, name: true, code: true } },
          },
        },
        liveExam: {
          include: {
            course: { select: { id: true, name: true, code: true } },
            subject: { select: { id: true, name: true, code: true } },
            questions: {
              where: { deletedAt: null },
              orderBy: { questionOrder: 'asc' },
              include: { question: true },
            },
          },
        },
        answers: { where: { deletedAt: null } },
      },
    });

    if (!attempt) {
      throw new NotFoundException('Exam attempt not found.');
    }

    const exam = attempt.liveExam;
    const isTeacherOrAdmin = user.role === 'SUPER_ADMIN' || user.role === 'ACADEMY_ADMIN' || user.role === 'TEACHER';

    if (!isTeacherOrAdmin) {
      const student = await this.getStudentProfile(academyId, user.id);
      if (attempt.studentId !== student.id) {
        throw new ForbiddenException('Access denied to other student attempts.');
      }
      if (attempt.status === 'IN_PROGRESS') {
        throw new BadRequestException(
          'Results are only available after the exam attempt is submitted.',
        );
      }
    }

    const answersMap = new Map(attempt.answers.map((a) => [a.questionId, a]));
    const now = new Date();
    const isExamEnded = now > exam.endAt;

    const canViewScore = isTeacherOrAdmin || exam.showResultAfterSubmit;
    const canViewCorrectAnswers =
      isTeacherOrAdmin || (exam.showCorrectAnswersAfterExam && isExamEnded);

    const questionOrder: string[] = (attempt.questionOrder as string[]) || [];
    const questionsList = questionOrder
      .map((qid) => exam.questions.find((eq) => eq.questionId === qid))
      .filter((eq): eq is NonNullable<typeof eq> => !!eq)
      .map((eq) => {
        const q = eq.question;
        const studentAns = answersMap.get(q.id);
        const marks = eq.marksOverride !== null ? Number(eq.marksOverride) : Number(q.marks);
        const negMarks =
          eq.negativeMarksOverride !== null
            ? Number(eq.negativeMarksOverride)
            : exam.negativeMarkingEnabled
              ? Number(exam.defaultNegativeMarks || q.negativeMarks)
              : 0;

        return {
          id: q.id,
          questionText: q.questionText,
          questionType: q.questionType,
          marks,
          negativeMarks: negMarks,
          options: q.options,
          section: eq.section || 'General',
          studentAnswer: {
            selectedOptionIds: studentAns?.selectedOptionIds || [],
            numericalAnswer: studentAns?.numericalAnswer ? Number(studentAns.numericalAnswer) : null,
            textAnswer: studentAns?.textAnswer || null,
            isCorrect: canViewCorrectAnswers ? studentAns?.isCorrect : undefined,
            marksAwarded: canViewScore && studentAns?.marksAwarded !== null ? Number(studentAns?.marksAwarded) : undefined,
          },
          correctAnswer: canViewCorrectAnswers ? q.correctAnswer : undefined,
          explanation: canViewCorrectAnswers ? q.explanation : undefined,
        };
      });

    const isPassed =
      attempt.score !== null ? Number(attempt.score) >= Number(exam.passingMarks) : false;

    return {
      attemptId: attempt.id,
      liveExamId: exam.id,
      examTitle: exam.title,
      course: exam.course,
      subject: exam.subject,
      student: {
        id: attempt.student.id,
        name: `${attempt.student.user.firstName} ${attempt.student.user.lastName}`,
        admissionNumber: attempt.student.admissionNumber,
        batch: attempt.student.batch,
      },
      status: attempt.status,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      score: canViewScore && attempt.score !== null ? Number(attempt.score) : null,
      totalMarks: Number(attempt.totalMarks),
      passingMarks: Number(exam.passingMarks),
      isPassed: canViewScore ? isPassed : null,
      correctCount: canViewScore ? attempt.correctCount : null,
      incorrectCount: canViewScore ? attempt.incorrectCount : null,
      unansweredCount: canViewScore ? attempt.unansweredCount : null,
      tabSwitchCount: attempt.tabSwitchCount,
      canViewCorrectAnswers,
      questions: questionsList,
    };
  }

  // =========================================================================
  // 23. TEACHER/ADMIN: PAGINATED SUBMISSIONS LIST
  // =========================================================================
  async getExamSubmissions(
    academyId: string,
    user: any,
    liveExamId: string,
    query?: QuerySubmissionsDto,
  ) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id: liveExamId, academyId, deletedAt: null },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    const page = query?.page || 1;
    const limit = Math.min(query?.limit || 20, 100);
    const skip = (page - 1) * limit;

    const whereClause: Prisma.LiveExamAttemptWhereInput = {
      liveExamId,
      academyId,
      deletedAt: null,
    };

    if (query?.status) {
      whereClause.status = query.status;
    }

    if (query?.search || query?.batchId) {
      const studentConditions: Prisma.StudentWhereInput = {};
      if (query?.batchId) {
        studentConditions.batchId = query.batchId;
      }
      if (query?.search) {
        studentConditions.OR = [
          { admissionNumber: { contains: query.search, mode: 'insensitive' } },
          { user: { firstName: { contains: query.search, mode: 'insensitive' } } },
          { user: { lastName: { contains: query.search, mode: 'insensitive' } } },
        ];
      }
      whereClause.student = studentConditions;
    }

    const [total, attempts] = await Promise.all([
      this.prisma.liveExamAttempt.count({ where: whereClause }),
      this.prisma.liveExamAttempt.findMany({
        where: whereClause,
        skip,
        take: limit,
        orderBy: { startedAt: 'desc' },
        include: {
          student: {
            include: {
              user: { select: { firstName: true, lastName: true, email: true } },
              batch: { select: { id: true, name: true, code: true } },
            },
          },
        },
      }),
    ]);

    const data = attempts.map((att) => {
      const durationSeconds = att.submittedAt
        ? Math.floor((new Date(att.submittedAt).getTime() - new Date(att.startedAt).getTime()) / 1000)
        : null;

      return {
        id: att.id,
        attemptNumber: att.attemptNumber,
        student: {
          id: att.student.id,
          admissionNumber: att.student.admissionNumber,
          name: `${att.student.user.firstName} ${att.student.user.lastName}`,
          email: att.student.user.email,
          batch: att.student.batch,
        },
        status: att.status,
        score: att.score !== null ? Number(att.score) : null,
        totalMarks: Number(att.totalMarks),
        correctCount: att.correctCount,
        incorrectCount: att.incorrectCount,
        unansweredCount: att.unansweredCount,
        tabSwitchCount: att.tabSwitchCount,
        startedAt: att.startedAt,
        submittedAt: att.submittedAt,
        durationSeconds,
      };
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // =========================================================================
  // 24. TEACHER/ADMIN: DB AGGREGATED ANALYTICS
  // =========================================================================
  async getExamAnalytics(academyId: string, user: any, liveExamId: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id: liveExamId, academyId, deletedAt: null },
      include: {
        batches: { where: { deletedAt: null } },
      },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');
    await this.validateTeacherScope(academyId, user, exam.courseId, exam.subjectId);

    const batchIds = exam.batches.map((b) => b.batchId);

    // Run database aggregations in parallel
    const [totalAssignedStudents, attemptCounts, scoreAggregates, tabSwitchAgg] = await Promise.all([
      this.prisma.student.count({
        where: {
          academyId,
          batchId: { in: batchIds },
          deletedAt: null,
        },
      }),
      this.prisma.liveExamAttempt.groupBy({
        by: ['status'],
        where: { liveExamId, academyId, deletedAt: null },
        _count: { id: true },
      }),
      this.prisma.liveExamAttempt.aggregate({
        where: {
          liveExamId,
          academyId,
          deletedAt: null,
          status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
        },
        _avg: { score: true },
        _max: { score: true },
        _min: { score: true },
        _count: { score: true },
      }),
      this.prisma.liveExamAttempt.aggregate({
        where: { liveExamId, academyId, deletedAt: null },
        _sum: { tabSwitchCount: true },
      }),
    ]);

    const countsMap = new Map(attemptCounts.map((c) => [c.status, c._count.id]));
    const started = Array.from(countsMap.values()).reduce((a, b) => a + b, 0);
    const submitted = countsMap.get('SUBMITTED') || 0;
    const autoSubmitted = countsMap.get('AUTO_SUBMITTED') || 0;
    const notAttempted = Math.max(0, totalAssignedStudents - started);

    const passingMarks = Number(exam.passingMarks);

    const [passCount, failCount, submittedDurations] = await Promise.all([
      this.prisma.liveExamAttempt.count({
        where: {
          liveExamId,
          academyId,
          deletedAt: null,
          status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
          score: { gte: passingMarks },
        },
      }),
      this.prisma.liveExamAttempt.count({
        where: {
          liveExamId,
          academyId,
          deletedAt: null,
          status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
          score: { lt: passingMarks },
        },
      }),
      this.prisma.liveExamAttempt.findMany({
        where: {
          liveExamId,
          academyId,
          deletedAt: null,
          status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
          submittedAt: { not: null },
        },
        select: { startedAt: true, submittedAt: true },
      }),
    ]);

    const averageDurationSeconds =
      submittedDurations.length > 0
        ? Math.round(
            submittedDurations.reduce((acc, a) => {
              const dur = Math.max(
                0,
                (new Date(a.submittedAt!).getTime() -
                  new Date(a.startedAt).getTime()) /
                  1000,
              );
              return acc + dur;
            }, 0) / submittedDurations.length,
          )
        : 0;

    const highestScore = scoreAggregates._max.score !== null ? Number(scoreAggregates._max.score) : 0;
    const lowestScore = scoreAggregates._min.score !== null ? Number(scoreAggregates._min.score) : 0;
    const averageScore =
      scoreAggregates._avg.score !== null ? parseFloat(Number(scoreAggregates._avg.score).toFixed(2)) : 0;
    const totalTabSwitches = tabSwitchAgg._sum.tabSwitchCount || 0;

    return {
      examId: exam.id,
      title: exam.title,
      totalAssignedStudents,
      started,
      submitted,
      autoSubmitted,
      notAttempted,
      highestScore,
      lowestScore,
      averageScore,
      passingMarks,
      passCount,
      failCount,
      averageDurationSeconds,
      totalTabSwitches,
    };
  }

  // =========================================================================
  // 25. TEACHER/ADMIN: LEADERBOARD
  // =========================================================================
  async getExamLeaderboard(academyId: string, user: any, liveExamId: string) {
    const exam = await this.prisma.liveExam.findFirst({
      where: { id: liveExamId, academyId, deletedAt: null },
      include: { batches: { where: { deletedAt: null } } },
    });
    if (!exam) throw new NotFoundException('Live exam not found.');

    if (user.role === 'STUDENT') {
      const student = await this.getStudentProfile(academyId, user.id);
      const isEnrolled = exam.batches.some((b) => b.batchId === student.batchId);
      const isEnded = new Date() > new Date(exam.endAt) || exam.status === 'COMPLETED';
      if (!isEnrolled || !isEnded || !exam.showResultAfterSubmit) {
        throw new ForbiddenException(
          'Leaderboard is not available for this exam.',
        );
      }
    }

    const attempts = await this.prisma.liveExamAttempt.findMany({
      where: {
        liveExamId,
        academyId,
        status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
        deletedAt: null,
      },
      include: {
        student: {
          include: {
            user: { select: { firstName: true, lastName: true } },
            batch: { select: { name: true } },
          },
        },
      },
      orderBy: [{ score: 'desc' }, { submittedAt: 'asc' }],
      take: 50,
    });

    return attempts.map((att, idx) => {
      const durationSeconds = att.submittedAt
        ? Math.floor((new Date(att.submittedAt).getTime() - new Date(att.startedAt).getTime()) / 1000)
        : 0;

      return {
        rank: idx + 1,
        studentName: `${att.student.user.firstName} ${att.student.user.lastName}`,
        admissionNumber: att.student.admissionNumber,
        batchName: att.student.batch.name,
        score: att.score,
        totalMarks: att.totalMarks,
        durationSeconds,
        submittedAt: att.submittedAt,
      };
    });
  }
}
