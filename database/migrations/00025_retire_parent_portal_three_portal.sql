-- Migration 00025: Retire standalone Parent portal (3-portal architecture: Admin, Tutor, Student)
-- NON-DESTRUCTIVE: preserves all historical parent_profiles, parent_student_links, guardian contacts,
-- leads, admissions, and financial audit logs. Only revokes standalone login sessions for Parent-only accounts.

DO $$
BEGIN
  -- Revoke active refresh tokens and mark Parent-only users inactive (never delete historical rows)
  UPDATE users u
  SET refresh_token = NULL,
      status = 'inactive',
      updated_at = NOW()
  WHERE u.deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = u.id AND ur.deleted_at IS NULL AND r.code = 'PARENT'
    )
    AND NOT EXISTS (
      SELECT 1 FROM user_roles ur2
      JOIN roles r2 ON r2.id = ur2.role_id
      WHERE ur2.user_id = u.id AND ur2.deleted_at IS NULL AND r2.code IN ('ACADEMY_ADMIN', 'TEACHER', 'STUDENT')
    );

  -- Create integration_configs table for safe non-secret Admin Integration Management metadata
  CREATE TABLE IF NOT EXISTS integration_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    provider_key VARCHAR(80) NOT NULL,
    category VARCHAR(50) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'NOT_CONFIGURED',
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    last_verified_at TIMESTAMPTZ,
    last_error TEXT,
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_integration_config_academy_provider UNIQUE (academy_id, provider_key)
  );
  ALTER TABLE integration_configs ENABLE ROW LEVEL SECURITY;

  -- Record architectural transition in audit log
  INSERT INTO audit_logs (academy_id, action, entity_type, entity_id, changes, created_at)
  SELECT a.id, 'PARENT_PORTAL_RETIRED', 'academy', a.id,
         '{"portals":["ACADEMY_ADMIN","TEACHER","STUDENT"],"guardianRecordsPreserved":true}'::jsonb, NOW()
  FROM academies a
  WHERE a.deleted_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM audit_logs al
      WHERE al.academy_id = a.id AND al.action = 'PARENT_PORTAL_RETIRED'
    );
END $$;
