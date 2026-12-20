import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { StudentModule } from './student/student.module';
import { TeacherModule } from './teacher/teacher.module';
import { AcademicModule } from './academic/academic.module';
import { AttendanceModule } from './attendance/attendance.module';
import { FinanceModule } from './finance/finance.module';
import { LmsModule } from './lms/lms.module';
import { AssignmentModule } from './assignment/assignment.module';
import { ExamModule } from './exam/exam.module';
import { NotificationModule } from './notification/notification.module';
import { CmsModule } from './cms/cms.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { MediaModule } from './media/media.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { AcademyModule } from './academy/academy.module';
import { UserModule } from './user/user.module';
import { BranchModule } from './branch/branch.module';
import { EmailModule } from './email/email.module';
import { LiveClassModule } from './live-class/live-class.module';
import { RecordedClassModule } from './recorded-class/recorded-class.module';
import { LiveExamModule } from './live-exam/live-exam.module';
import { LoggingMiddleware } from './common/middleware/logging.middleware';
import { RateLimitMiddleware } from './common/middleware/rate-limit.middleware';
import configuration from './config/configuration';

@Module({
  imports: [
    // Configure Global environment parameters
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    PrismaModule,
    AuthModule,
    AcademyModule,
    UserModule,
    BranchModule,
    EmailModule,
    TeacherModule,
    StudentModule,
    AcademicModule,
    AttendanceModule,
    FinanceModule,
    LmsModule,
    AssignmentModule,
    ExamModule,
    NotificationModule,
    CmsModule,
    AnalyticsModule,
    MediaModule,
    LiveClassModule,
    RecordedClassModule,
    LiveExamModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Bind application-wide logging and rate-limiting middleware
    consumer.apply(LoggingMiddleware, RateLimitMiddleware).forRoutes('*');
  }
}
