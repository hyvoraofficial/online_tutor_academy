# ScholarB Academy — Deployment Guide

> **Notice:** Do **not** deploy to production without explicit client approval, production secrets, and completion of the pre-production security checklist (including dependency upgrades noted in `SCHOLARB_SECURITY_AND_OPERATIONS.md`).

## 1. Recommended Topology
- **Frontend (Next.js standalone):** Vercel or Docker container (`output: standalone`)
- **Backend (NestJS API):** Render / persistent container (avoid sleeping/ephemeral instances for SSE & financial transactions)
- **Database:** Managed PostgreSQL 14+ / Supabase Postgres with TLS (`DB_SSL_REJECT_UNAUTHORIZED=true`)
- **Storage:** Private Supabase Storage bucket (`STORAGE_BUCKET_NAME`) or S3-compatible object store

## 2. Environment Variables
### Backend (`backend/.env`)
```env
NODE_ENV=production
APP_MODE=production
PORT=3002
TRUST_PROXY=true
DATABASE_URL=postgresql://USER:PASS@HOST:5432/scholarb_prod?sslmode=require
DIRECT_URL=postgresql://USER:PASS@HOST:5432/scholarb_prod?sslmode=require
JWT_SECRET=<generate-64-byte-hex>
JWT_EXPIRES_IN=15m
CONFIG_ENCRYPTION_KEY=<generate-32-byte-hex>
CORS_ORIGINS=https://app.scholarb.com
COOKIE_SAMESITE=lax
DEFAULT_CURRENCY=INR
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
STORAGE_BUCKET_NAME=scholarb-private
# Optional external integrations:
# RAZORPAY_KEY_ID=
# RAZORPAY_WEBHOOK_SECRET=
# EMAIL_PROVIDER=resend
# RESEND_API_KEY=
# JITSI_DOMAIN=
# JITSI_APP_ID=
# JITSI_APP_SECRET=
# ENABLE_SWAGGER=false
```

### Frontend (`frontend/.env.production`)
```env
NEXT_PUBLIC_API_URL=https://api.scholarb.com/api/v1
NEXT_PUBLIC_TENANT_SUBDOMAIN=scholarb
NEXT_PUBLIC_TENANT_DOMAIN_MAP={"app.scholarb.com":"scholarb","scholarb.com":"scholarb"}
```

## 3. Database Migration & Clean Production Initialization
1. Replay all migrations in order from `database/migrations/` (`00001` through `00025_retire_parent_portal_three_portal.sql`) against a fresh PostgreSQL database using `psql -v ON_ERROR_STOP=1 -f <file>`.
2. Generate Prisma Client: `cd backend && npx prisma generate`.
3. Initialize **minimal production shell** (zero synthetic students/money!):
   ```bash
   cd backend
   INITIAL_ADMIN_EMAIL=director@scholarb.com \
   INITIAL_ADMIN_PASSWORD='<strong-unique-16+-char-password>' \
   npx ts-node --transpile-only prisma/init-production.ts
   ```
4. **Never** run `seed.ts`, `seed-wallet-ecosystem.ts`, or `seed-demo-clean.ts` against production (`APP_MODE=production` explicitly blocks them).

## 4. Build & Run Commands
### Backend
```bash
npm --prefix backend ci
npm --prefix backend run build
node backend/dist/src/main.js
```
### Frontend (Standalone — Static Assets Now Automated!)
```bash
npm --prefix frontend ci
npm --prefix frontend run build
PORT=3001 HOSTNAME=0.0.0.0 node frontend/.next/standalone/server.js
```
> *Automated:* `frontend/package.json` `build` runs `next build --webpack` and automatically copies `.next/static` and `public` into `.next/standalone/`.

## 5. Health Checks, Backups & Rollback
- **Health endpoint:** `GET /api/v1/health`
- **Backup:** Daily encrypted `pg_dump -Fc` to durable off-instance storage (verified locally on `scholarb_demo_clean`).
- **Restore:** `pg_restore -d <target_db> --clean --if-exists <backup.dump>` followed by `POST /api/v1/finance/reconciliation/run`.
- **Rollback:** Migrations `00023`–`00025` are additive and non-destructive; roll back app containers to the previous release tag while retaining ledger immutability.
- **Git protection:** `upstream-eduerp` push URL must remain `DISABLED`.
