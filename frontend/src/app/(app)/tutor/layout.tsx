'use client';

import * as React from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { PortalShell } from '@/components/shared/PortalShell';

export default function TutorPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard allowedRoles={['TEACHER', 'ACADEMY_ADMIN']}>
      <PortalShell>{children}</PortalShell>
    </AuthGuard>
  );
}
