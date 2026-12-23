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
import { IntegrationsModule } from './integrations/integrations.module';
import { CrmModule } from './crm/crm.module';
import { AdmissionsModule } from './admissions/admissions.module';
import { DemosModule } from './demos/demos.module';
import { ParentsModule } from './parents/parents.module';
import { TutorMatchingModule } from './tutor-matching/tutor-matching.module';
import { PackagesModule } from './packages/packages.module';
import { CompensationModule } from './compensation/compensation.module';
import { SchedulingModule } from './scheduling/scheduling.module';
import { ProgressModule } from './progress/progress.module';
import { CommunicationModule } from './communication/communication.module';
import { SupportModule } from './support/support.module';
import { AutomationModule } from './automation/automation.module';
import { LedgerModule } from './ledger/ledger.module';
import { WalletModule } from './wallet/wallet.module';
import { SponsorsModule } from './sponsors/sponsors.module';
import { MarketplaceModule } from './marketplace/marketplace.module';
import { RealtimeModule } from './realtime/realtime.module';
import { CertificationModule } from './certification/certification.module';
import { CareerModule } from './career/career.module';
import { ZohoImportModule } from './zoho-import/zoho-import.module';
import { ExecutiveController } from './analytics/executive.controller';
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
    IntegrationsModule,
    CrmModule,
    AdmissionsModule,
    DemosModule,
    ParentsModule,
    TutorMatchingModule,
    PackagesModule,
    CompensationModule,
    SchedulingModule,
    ProgressModule,
    CommunicationModule,
    SupportModule,
    AutomationModule,
    LedgerModule,
    WalletModule,
    SponsorsModule,
    MarketplaceModule,
    RealtimeModule,
    CertificationModule,
    CareerModule,
    ZohoImportModule,
    HealthModule,
  ],
  controllers: [AppController, ExecutiveController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Bind application-wide logging and rate-limiting middleware
    consumer.apply(LoggingMiddleware, RateLimitMiddleware).forRoutes('*');
  }
}
