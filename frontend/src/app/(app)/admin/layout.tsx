'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { PortalShell } from '@/components/shared/PortalShell';
import { useAuthStore } from '@/store/useAuthStore';
import { FINANCE_ALLOWED_ROUTES, isFinanceAccount } from '@/config/navigation';

export default function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role } = useAuthStore();

  const isFinance = role === 'ACADEMY_ADMIN' && isFinanceAccount(user?.email);
  const isAllowedFinanceRoute =
    !isFinance ||
    FINANCE_ALLOWED_ROUTES.some(
      (route) => pathname === route || pathname?.startsWith(`${route}/`),
    );

  React.useEffect(() => {
    if (isFinance && !isAllowedFinanceRoute) {
      router.replace('/admin/wallets');
    }
  }, [isFinance, isAllowedFinanceRoute, router]);

  return (
    <AuthGuard allowedRoles={['ACADEMY_ADMIN']}>
      <PortalShell>{isAllowedFinanceRoute ? children : null}</PortalShell>
    </AuthGuard>
  );
}
