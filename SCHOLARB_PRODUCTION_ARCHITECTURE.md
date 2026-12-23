# ScholarB Academy — Production Architecture

## 1. Three-Portal Architecture
ScholarB Academy is a dedicated, white-label online tutoring, skill development, academic, financial, and business management platform with **exactly three primary portals**:

1. **Admin Portal** (`/admin/*`) — Executive dashboard, CRM, admissions, demos, students, **guardian contacts (non-login)**, tutors & allocation, scheduling, LMS, packages, finance, closed-loop wallets, double-entry ledger, reconciliation, sponsors & programs, marketplace & inventory, certifications, hiring partners & placements, internal mailbox & announcements, automation, **Integration Management**, Zoho CSV dry-run import, reports, settings & RBAC.
2. **Tutor / Instructor Portal** (`/tutor/*`, `/teacher/*`) — Assigned academic & skill courses, enrolled students (zero wallet exposure), live & recorded classes, attendance, assignments, assessments, grading, progress, availability, calendar, earnings, internal mailbox & announcements.
3. **Student Portal** (`/student/*`) — Unified learner-facing experience incorporating retired Parent portal functions: dashboard, **My Wallet**, **Marketplace**, **My Orders**, **My Learning**, **Fees & Packages**, **My Skills & Certificates**, **Career Centre**, calendar, live/recorded classes, assignments, assessments, progress, results, **read-only Guardian Info**, internal mailbox & announcements, support, profile.

- **Retired & Blocked:** `SUPER_ADMIN` portal (removed, denied in `AuthService`, `JwtStrategy`, `RbacGuard`, and `proxy.ts`) and standalone `PARENT` portal (`/parent/*` deleted & redirected `307 -> /login`; login rejected `401`/`403`; existing Parent-only accounts deactivated with `refresh_token = NULL` via migration `00025`).
- **No separate portals** for sponsors, hiring partners, finance, or marketplace managers — all operate via permissioned Admin workflows.

## 2. Application Stack
- **Frontend:** Next.js `16.2.12` (App Router, `output: standalone`), React, TypeScript, Tailwind CSS, exact live `https://scholarb.com/` design system (`#ff006e` primary, `#e50063` hover, `#323f44` charcoal, `#efefef` surfaces, `Roboto`, pill buttons).
- **Backend:** NestJS modular monolith, REST API under `/api/v1`, Prisma ORM (`7.9.1`), JWT in **HttpOnly cookies** (`scholarb_access_token` / `scholarb_refresh_token`), RBAC + institutional isolation.
- **Database:** PostgreSQL `14+` / Supabase-compatible (`151` tables in `public` schema, additive SQL migrations in `database/migrations/00001..00025`).
- **Real-Time:** Authenticated Server-Sent Events (`GET /api/v1/events/stream`) backed by `transactional_outbox_events` — zero paid external WebSocket providers required.

## 3. Core Backend Modules
| Domain | Modules |
|---|---|
| Core Platform & Auth | `AuthModule`, `AcademyModule`, `UserModule`, `BranchModule`, `HealthModule`, `IntegrationsModule` |
| Academics & Tutoring | `StudentModule`, `TeacherModule`, `AcademicModule`, `AttendanceModule`, `LmsModule`, `AssignmentModule`, `ExamModule`, `LiveClassModule`, `RecordedClassModule`, `LiveExamModule`, `SchedulingModule`, `ProgressModule`, `TutorMatchingModule` |
| Business Ops & CRM | `CrmModule`, `AdmissionsModule`, `DemosModule`, `ParentsModule` (Admin-managed guardians + Student read-only `/parents/student/me`), `PackagesModule`, `CompensationModule`, `SupportModule`, `AutomationModule`, `AnalyticsModule` |
| Wallet, Ledger & Commerce | `LedgerModule` (`LedgerService`, `ReconciliationService`), `WalletModule` (`WalletService`, `WalletPolicyService`, `WalletExpiryService`), `SponsorsModule`, `MarketplaceModule`, `FinanceModule` |
| Learning Commerce Extensions | `CommunicationModule` (legacy conversations + `CommunicationHubService` inbox/sent/drafts/archive/trash/announcements), `RealtimeModule`, `CertificationModule`, `CareerModule`, `ZohoImportModule` |

## 4. Closed-Loop Financial Architecture
- **Monetary Representation:** Integer minor units (`BIGINT` INR paise). Serialized as strings in JSON; formatted via `BigInt` helpers in frontend (`wallet-ecosystem-api.ts`).
- **Single Posting Authority:** Every balance movement passes through `LedgerService.postJournal()` enforcing `sum(DEBIT) == sum(CREDIT) > 0`, sorted-UUID `SELECT ... FOR UPDATE` row locking, and `UNIQUE idempotency_key`.
- **Database Immutability:** PostgreSQL triggers in `00024_wallet_integrity_constraints_rls.sql` block `UPDATE` and `DELETE` on `ledger_transactions` and `ledger_entries`.
- **Independent Reconciliation:** `ReconciliationService` verifies journal balance, `STUDENT_WALLET == availableBalanceMinor`, aggregate `STUDENT_RESERVED == sum(reservedBalanceMinor)`, active holds sum, funding lot sums, non-overallocated sponsor programs, and refund limits.
- **Disabled by Policy:** Cash withdrawals, P2P student transfers, external merchant payouts, crypto, and personal wallet top-ups.

## 5. Security & Multi-Environment Isolation
- **Local Development / Snapshot DB:** `scholarb_local` (150 original students, 120 retired Parent logins w/ preserved guardian profiles, `₹10L` test cohort).
- **Clean Client Demo DB:** `scholarb_demo_clean` (exact 8 students, 4 instructors, 3 admins, 3 sponsors, 3 programs, 6 courses, 8 products, 3 hiring partners, 4 opportunities).
- **Production DB:** Initialized exclusively via `backend/prisma/init-production.ts` (zero synthetic users/money).
- **Server-Side Mode:** `APP_MODE=demo|production` controlled exclusively by server env vars.
