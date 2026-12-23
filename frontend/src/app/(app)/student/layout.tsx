'use client';

import * as React from 'react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { PortalShell } from '@/components/shared/PortalShell';

export default function StudentPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard allowedRoles={['STUDENT']}>
      <PortalShell>{children}</PortalShell>
    </AuthGuard>
  );
}
