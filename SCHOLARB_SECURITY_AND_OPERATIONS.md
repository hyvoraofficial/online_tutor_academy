# ScholarB Academy — Security & Operations Runbook

## 1. Authentication & Portal Controls
- **Exact 3 Portals:** `ACADEMY_ADMIN`, `TEACHER`, `STUDENT`.
- **Retired & Blocked:** `SUPER_ADMIN` and standalone `PARENT` roles rejected in `AuthService.login`, `JwtStrategy.validate`, `RbacGuard.canActivate`, and Next.js `proxy.ts`.
- **Sessions:** JWT in **HttpOnly** cookies (`scholarb_access_token`, `scholarb_refresh_token`), SHA-256 hashed refresh tokens in DB (avoids bcrypt 72-byte JWT truncation), explicit role verification on login, `status='inactive'` + `refresh_token=NULL` enforced on retired Parent-only accounts via migration `00025`.
- **Recommended Pre-Launch Enhancement:** Enable TOTP-based MFA for `ACADEMY_ADMIN` accounts (Director / Finance Manager) before live production funds go live.

## 2. Financial Controls & Invariants
- All balances stored in PostgreSQL `BIGINT` minor currency units (INR paise).
- Sole posting authority: `LedgerService.postJournal()` (`DEBIT == CREDIT > 0`, sorted UUID `FOR UPDATE` locking, unique `idempotency_key`).
- PostgreSQL immutability triggers block `UPDATE` and `DELETE` on `ledger_transactions` and `ledger_entries`.
- Maker-checker enforced on `SponsorFundReceipt` verification and `FinancialApproval` reviews.
- Disabled by policy: cash withdrawals, P2P transfers, external merchant payments, crypto, and personal wallet top-ups.
- Real-money Razorpay webhooks fail closed (`crypto.timingSafeEqual` HMAC-SHA256) with zero bypass strings.

## 3. Data Privacy & Safeguarding
- Tutors (`/enrollments/instructor`) and Hiring Partners (`/career/applications`) receive **zero** student wallet or sponsor funding fields.
- Public certificate verification (`GET /api/v1/certificates/verify/:code`) exposes minimal validity info (no email, phone, or wallet data).
- Students cannot message arbitrary other students (`CommunicationHubService.getAllowedRecipients`).
- Student Guardian Info (`GET /api/v1/parents/student/me`) is strictly read-only; verified guardian links and consent records require Admin authorization.

## 4. Dependency Vulnerability Audit (Updated 2026-12-22 — Release Closure)
- **Frontend (`frontend/`):** **0 production vulnerabilities** (`npm audit --omit=dev --audit-level=high` → `found 0 vulnerabilities`). Upgraded `next@16.2.12 → 16.5.3` + `eslint-config-next@16.5.3` + patched `postcss`, `sharp`, `zod`, `nanoid`, `source-map-js`.
- **Backend (`backend/`):** Reduced from **16 → 4** production advisories using semver-compatible `npm audit fix` (`@nestjs/platform-express`, `multer`, `body-parser`, `proxy-addr`, `ws`, `fast-uri`, `cross-spawn`, `js-yaml`, `prisma@7.10.1`). The **4 remaining** are CLI/unused transitive advisories: `prisma`/`@prisma/config` → `effect` ReDoS (not in runtime HTTP paths) and `mysql2` (ScholarB uses PostgreSQL exclusively). Fixing them requires downgrading Prisma 7→6 (breaking change) — explicitly documented & tracked for Prisma upstream patch.
- **Persistent Local Storage (Dev/Demo Only):** `StorageService` supports HMAC-SHA256 signed local disk storage under `backend/storage_local/` with path-traversal blocking and `nosniff` download headers when `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` are unset and `APP_MODE !== 'production'`. **Automatically disabled when `APP_MODE=production`.**

## 5. Secret Scan Results
- Scanned `backend/src` & `frontend/src` for `test-signature-bypass`, `razorpay_webhook_secret_fallback`, `sk_live_`, `rk_live_`, private keys.
- **Result:** `0` hardcoded live secrets, `0` webhook bypasses in runtime code (`test-signature-bypass` exists solely inside the negative security Jest test).

## 6. Operational Runbooks
- **Reconciliation Drift Detected:** Do NOT edit wallet rows directly. Inspect `reconciliation_records.discrepancies_json`, identify the offending journal/hold/lot, and post a compensating transaction via `LedgerService`.
- **Backup & Restore:** Daily `pg_dump -Fc` (tested: `485K` on `scholarb_demo_clean`), quarterly test restore into disposable DB, followed by `POST /api/v1/finance/reconciliation/run`.
- **Incident Response:** Freeze affected wallets (`POST /wallets/:id/freeze`), rotate `JWT_SECRET` (invalidates all sessions), review `audit_logs`, and preserve immutable ledger history.
