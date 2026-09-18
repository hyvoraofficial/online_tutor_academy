import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LiveExamService } from './live-exam.service';
import { CreateQuestionDto } from './dto/create-question.dto';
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
import { TabSwitchDto } from './dto/tab-switch.dto';
import { QuerySubmissionsDto } from './dto/query-submissions.dto';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Live Exams')
@ApiBearerAuth()
@ApiHeader({
  name: 'X-Academy-Subdomain',
  description: 'Academy subdomain tenant descriptor (e.g. demo)',
  required: true,
})
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('live-exams')
export class LiveExamController {
  constructor(private readonly liveExamService: LiveExamService) {}

  // ==========================================
  // QUESTION BANK ENDPOINTS
  // ==========================================
  @Post('questions')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('question-bank:create')
  @ApiOperation({ summary: 'Create a new question in Question Bank' })
  async createQuestion(@Req() req: any, @Body() dto: CreateQuestionDto) {
    const data = await this.liveExamService.createQuestion(
      req.tenant.id,
      req.user,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Question created successfully in Question Bank.',
    };
  }

  @Get('questions')
  @RequirePermissions('question-bank:read')
  @ApiOperation({ summary: 'List questions from Question Bank with filters' })
  async findAllQuestions(@Req() req: any, @Query() query: QueryQuestionDto) {
    const data = await this.liveExamService.findAllQuestions(
      req.tenant.id,
      req.user,
      query,
    );
    return {
      success: true,
      data,
      message: 'Questions retrieved successfully.',
    };
  }

  @Get('questions/:id')
  @RequirePermissions('question-bank:read')
  @ApiOperation({ summary: 'Get question details by ID' })
  @ApiParam({ name: 'id', description: 'Question UUID' })
  async findOneQuestion(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.findOneQuestion(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Question retrieved successfully.',
    };
  }

  @Patch('questions/:id')
  @RequirePermissions('question-bank:update')
  @ApiOperation({ summary: 'Update question in Question Bank' })
  @ApiParam({ name: 'id', description: 'Question UUID' })
  async updateQuestion(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateQuestionDto,
  ) {
    const data = await this.liveExamService.updateQuestion(
      req.tenant.id,
      req.user,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Question updated successfully.',
    };
  }

  @Delete('questions/:id')
  @RequirePermissions('question-bank:delete')
  @ApiOperation({ summary: 'Delete question from Question Bank' })
  @ApiParam({ name: 'id', description: 'Question UUID' })
  async removeQuestion(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.removeQuestion(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Question deleted successfully.',
    };
  }

  // ==========================================
  // STUDENT CONTEXT EXAM LISTS
  // ==========================================
  @Get('student/upcoming')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'List upcoming live exams for logged in student' })
  async getStudentUpcomingExams(@Req() req: any) {
    const data = await this.liveExamService.getStudentExamsByStatus(
      req.tenant.id,
      req.user,
      'upcoming',
    );
    return {
      success: true,
      data,
      message: 'Upcoming exams retrieved successfully.',
    };
  }

  @Get('student/live')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'List active/live exams currently open for logged in student' })
  async getStudentLiveExams(@Req() req: any) {
    const data = await this.liveExamService.getStudentExamsByStatus(
      req.tenant.id,
      req.user,
      'live',
    );
    return {
      success: true,
      data,
      message: 'Live exams retrieved successfully.',
    };
  }

  @Get('student/completed')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'List completed exams and past attempts for logged in student' })
  async getStudentCompletedExams(@Req() req: any) {
    const data = await this.liveExamService.getStudentExamsByStatus(
      req.tenant.id,
      req.user,
      'completed',
    );
    return {
      success: true,
      data,
      message: 'Completed exams retrieved successfully.',
    };
  }

  // ==========================================
  // LIVE EXAM CREATION & MANAGEMENT
  // ==========================================
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('live-exams:create')
  @ApiOperation({ summary: 'Create a new live exam' })
  async create(@Req() req: any, @Body() dto: CreateLiveExamDto) {
    const data = await this.liveExamService.createLiveExam(
      req.tenant.id,
      req.user,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Live exam created successfully.',
    };
  }

  @Get()
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'List live exams with filters and pagination' })
  async findAll(@Req() req: any, @Query() query: QueryLiveExamDto) {
    const data = await this.liveExamService.findAllLiveExams(
      req.tenant.id,
      req.user,
      query,
    );
    return {
      success: true,
      data,
      message: 'Live exams retrieved successfully.',
    };
  }

  @Get(':id')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Get live exam details' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async findOne(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.findOneLiveExam(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live exam details retrieved successfully.',
    };
  }

  @Patch(':id')
  @RequirePermissions('live-exams:update')
  @ApiOperation({ summary: 'Update live exam metadata/batches' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async update(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateLiveExamDto,
  ) {
    const data = await this.liveExamService.updateLiveExam(
      req.tenant.id,
      req.user,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Live exam updated successfully.',
    };
  }

  @Patch(':id/publish')
  @RequirePermissions('live-exams:update')
  @ApiOperation({ summary: 'Publish live exam to assigned batches' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async publish(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.publishLiveExam(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live exam published successfully.',
    };
  }

  @Patch(':id/cancel')
  @RequirePermissions('live-exams:manage')
  @ApiOperation({ summary: 'Cancel live exam' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async cancel(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.cancelLiveExam(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live exam cancelled.',
    };
  }

  @Patch(':id/complete')
  @RequirePermissions('live-exams:manage')
  @ApiOperation({ summary: 'Mark live exam as completed' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async complete(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.completeLiveExam(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live exam completed.',
    };
  }

  @Patch(':id/archive')
  @RequirePermissions('live-exams:manage')
  @ApiOperation({ summary: 'Archive live exam' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async archive(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.archiveLiveExam(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live exam archived.',
    };
  }

  @Delete(':id')
  @RequirePermissions('live-exams:delete')
  @ApiOperation({ summary: 'Soft-delete live exam' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async remove(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.removeLiveExam(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Live exam deleted.',
    };
  }

  // ==========================================
  // EXAM QUESTIONS MANAGEMENT
  // ==========================================
  @Post(':id/questions')
  @RequirePermissions('live-exams:update')
  @ApiOperation({ summary: 'Add a question from Question Bank into Live Exam' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async addQuestion(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: AddQuestionToExamDto,
  ) {
    const data = await this.liveExamService.addQuestionToExam(
      req.tenant.id,
      req.user,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Question added to live exam.',
    };
  }

  @Patch(':id/questions/reorder')
  @RequirePermissions('live-exams:update')
  @ApiOperation({ summary: 'Reorder questions within Live Exam' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async reorderQuestions(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ReorderQuestionsDto,
  ) {
    const data = await this.liveExamService.reorderQuestions(
      req.tenant.id,
      req.user,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Questions reordered.',
    };
  }

  @Delete(':id/questions/:questionId')
  @RequirePermissions('live-exams:update')
  @ApiOperation({ summary: 'Remove question from Live Exam' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'questionId', description: 'Question UUID' })
  async removeQuestionFromExam(
    @Req() req: any,
    @Param('id') id: string,
    @Param('questionId') questionId: string,
  ) {
    const data = await this.liveExamService.removeQuestionFromExam(
      req.tenant.id,
      req.user,
      id,
      questionId,
    );
    return {
      success: true,
      data,
      message: 'Question removed from exam.',
    };
  }

  // ==========================================
  // STUDENT CBT ATTEMPT LIFECYCLE
  // ==========================================
  @Post(':id/start')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Start or resume an authorized CBT attempt' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async startExam(@Req() req: any, @Param('id') id: string) {
    const data = await this.liveExamService.startExamAttempt(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Exam attempt initiated.',
    };
  }

  @Get(':id/attempt/:attemptId')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Get current attempt state on refresh or reconnection' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'attemptId', description: 'Attempt UUID' })
  async getAttemptState(
    @Req() req: any,
    @Param('id') id: string,
    @Param('attemptId') attemptId: string,
  ) {
    const data = await this.liveExamService.getAttemptState(
      req.tenant.id,
      req.user,
      id,
      attemptId,
    );
    return {
      success: true,
      data,
      message: 'Attempt state retrieved.',
    };
  }

  @Post(':id/attempt/:attemptId/answer')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Save student question response' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'attemptId', description: 'Attempt UUID' })
  async saveAnswer(
    @Req() req: any,
    @Param('id') id: string,
    @Param('attemptId') attemptId: string,
    @Body() dto: SaveAnswerDto,
  ) {
    const data = await this.liveExamService.saveAnswer(
      req.tenant.id,
      req.user,
      id,
      attemptId,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Answer saved.',
    };
  }

  @Post(':id/attempt/:attemptId/answers/batch')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Save multiple answers in an optimized batch' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'attemptId', description: 'Attempt UUID' })
  async saveAnswersBatch(
    @Req() req: any,
    @Param('id') id: string,
    @Param('attemptId') attemptId: string,
    @Body() dto: SaveBatchAnswersDto,
  ) {
    const data = await this.liveExamService.saveAnswersBatch(
      req.tenant.id,
      req.user,
      id,
      attemptId,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Batch answers saved successfully.',
    };
  }

  @Post(':id/attempt/:attemptId/mark-review')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Toggle mark for review state on a question' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'attemptId', description: 'Attempt UUID' })
  async markReview(
    @Req() req: any,
    @Param('id') id: string,
    @Param('attemptId') attemptId: string,
    @Body() dto: MarkReviewDto,
  ) {
    const data = await this.liveExamService.markReview(
      req.tenant.id,
      req.user,
      id,
      attemptId,
      dto,
    );
    return {
      success: true,
      data,
      message: 'Review flag updated.',
    };
  }

  @Post(':id/attempt/:attemptId/tab-switch')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Log tab switch / visibility change audit event' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'attemptId', description: 'Attempt UUID' })
  async logTabSwitch(
    @Req() req: any,
    @Param('id') id: string,
    @Param('attemptId') attemptId: string,
    @Body() _dto: TabSwitchDto,
  ) {
    const data = await this.liveExamService.logTabSwitch(
      req.tenant.id,
      req.user,
      id,
      attemptId,
    );
    return {
      success: true,
      data,
      message: 'Tab switch recorded.',
    };
  }

  @Post(':id/attempt/:attemptId/submit')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Submit CBT attempt for transactional grading' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'attemptId', description: 'Attempt UUID' })
  async submitExam(
    @Req() req: any,
    @Param('id') id: string,
    @Param('attemptId') attemptId: string,
  ) {
    const data = await this.liveExamService.submitExamAttempt(
      req.tenant.id,
      req.user,
      id,
      attemptId,
    );
    return {
      success: true,
      data,
      message: 'Exam submitted successfully.',
    };
  }

  @Get(':id/attempt/:attemptId/result')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Get submission result and breakdown' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  @ApiParam({ name: 'attemptId', description: 'Attempt UUID' })
  async getResult(
    @Req() req: any,
    @Param('id') id: string,
    @Param('attemptId') attemptId: string,
  ) {
    const data = await this.liveExamService.getAttemptResult(
      req.tenant.id,
      req.user,
      id,
      attemptId,
    );
    return {
      success: true,
      data,
      message: 'Result retrieved.',
    };
  }

  // ==========================================
  // TEACHER / ADMIN ANALYTICS & SUBMISSIONS
  // ==========================================
  @Get(':id/submissions')
  @RequirePermissions('live-exams:manage')
  @ApiOperation({ summary: 'Get paginated list of student submissions for an exam' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async getSubmissions(
    @Req() req: any,
    @Param('id') id: string,
    @Query() query: QuerySubmissionsDto,
  ) {
    const data = await this.liveExamService.getExamSubmissions(
      req.tenant.id,
      req.user,
      id,
      query,
    );
    return {
      success: true,
      data: data.data,
      meta: data.meta,
      message: 'Submissions retrieved.',
    };
  }

  @Get(':id/analytics')
  @RequirePermissions('live-exams:manage')
  @ApiOperation({ summary: 'Get aggregate CBT exam analytics' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async getAnalytics(
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const data = await this.liveExamService.getExamAnalytics(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Analytics retrieved.',
    };
  }

  @Get(':id/leaderboard')
  @RequirePermissions('live-exams:read')
  @ApiOperation({ summary: 'Get exam leaderboard ranking' })
  @ApiParam({ name: 'id', description: 'Live Exam UUID' })
  async getLeaderboard(
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const data = await this.liveExamService.getExamLeaderboard(
      req.tenant.id,
      req.user,
      id,
    );
    return {
      success: true,
      data,
      message: 'Leaderboard retrieved.',
    };
  }
}
