# Canonical Migration Workflow

This directory (`database/migrations/`) is the **single authoritative source of SQL migrations** for HYVORA EduERP.
`backend/prisma.config.ts` is configured with `migrations.path = "../database/migrations"`.

## Safety Rules
- Never run `prisma migrate reset`, `prisma db push --force-reset`, `DROP TABLE`, or `TRUNCATE` against shared or production databases.
- Always test new migrations against an **isolated local PostgreSQL instance** before applying to any deployed database.
- `00020_schema_alignment_and_indexes.sql` is **prepared only and NOT applied** to the deployed database. It requires explicit approval before execution.
- Prefer additive, idempotent DDL (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
