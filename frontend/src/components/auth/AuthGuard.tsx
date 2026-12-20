'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { UserRole, ROLES } from '@/config/roles';
import { ShieldAlert, Lock, ArrowRight, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { getAuthToken, clearAuthStorage } from '@/config/api.config';
import { authService } from '@/services/auth.service';

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export function AuthGuard({ children, allowedRoles }: AuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, role, token, logout } = useAuthStore();

  const [isChecking, setIsChecking] = React.useState(true);
  const [isAuthorized, setIsAuthorized] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;

    const verifySession = async () => {
      // 1. Check for existing session hints in store/storage/cookies
      const currentToken =
        token ||
        getAuthToken() ||
        (typeof window !== 'undefined'
          ? sessionStorage.getItem('auth-token') || localStorage.getItem('auth-token')
          : null);
      const storedUser =
        typeof window !== 'undefined'
          ? sessionStorage.getItem('auth-user') || localStorage.getItem('auth-user')
          : null;

      if (!currentToken && !storedUser) {
        if (!cancelled) {
          setIsAuthorized(false);
          setIsChecking(false);
          router.replace(`/login?returnUrl=${encodeURIComponent(pathname)}`);
        }
        return;
      }

      // 2. Verify session and role with backend /auth/me (auto-refreshes via HttpOnly cookie on 401)
      const verified = await authService.me();
      if (cancelled) return;

      if (!verified) {
        logout();
        clearAuthStorage();
        setIsAuthorized(false);
        setIsChecking(false);
        router.replace(`/login?returnUrl=${encodeURIComponent(pathname)}`);
        return;
      }

      // 3. Enforce role check strictly against server-verified role
      if (allowedRoles && allowedRoles.length > 0) {
        if (!verified.role || !allowedRoles.includes(verified.role)) {
          setIsAuthorized(false);
          setIsChecking(false);
          return;
        }
      }

      setIsAuthorized(true);
      setIsChecking(false);
    };

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [pathname, token, allowedRoles, router, logout]);

  // Loading state while checking auth
  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950 p-6 select-none">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6 animate-pulse" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50">Authenticating Access...</h3>
            <p className="text-xs text-slate-500">Verifying security token and portal permissions.</p>
          </div>
          <div className="w-6 h-6 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        </div>
      </div>
    );
  }

  // Unauthorized Access Screen (Role mismatch)
  if (!isAuthorized) {
    const activeRole = role || (typeof window !== 'undefined' ? (localStorage.getItem('auth-role') as UserRole) : null) || 'UNKNOWN';
    const activeEmail = user?.email || 'Logged in user';

    let targetPortal = '/login';
    if (activeRole && ROLES[activeRole as UserRole]?.landingPath) {
      targetPortal = ROLES[activeRole as UserRole].landingPath;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950 p-6 select-none">
        <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 text-center space-y-6 shadow-xl animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shrink-0">
            <ShieldAlert className="w-8 h-8" />
          </div>
          
          <div className="space-y-2">
            <Badge variant="error" className="px-3 py-1 font-bold">
              403 Unauthorized Access
            </Badge>
            <h3 className="text-lg font-black text-slate-950 dark:text-zinc-50">
              Access Restricted
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
              Your active account (<strong className="text-slate-900 dark:text-zinc-200 font-bold">{activeEmail}</strong>) with role{' '}
              <Badge variant="outline" className="font-mono text-[10px] uppercase ml-1">
                {activeRole}
              </Badge>{' '}
              does not have permission to view the requested portal page (
              <span className="font-mono text-slate-700 dark:text-zinc-300 font-semibold">{pathname}</span>).
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            {targetPortal !== '/login' && (
              <Button onClick={() => router.push(targetPortal)} className="w-full h-10 gap-2 cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                Go to My Permitted Portal <ArrowRight className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="outline"
              onClick={async () => {
                const activeTok = token || getAuthToken();
                if (activeTok) {
                  await authService.logout(activeTok).catch(() => {});
                }
                logout();
                clearAuthStorage();
                router.push('/login');
              }}
              className="w-full h-10 gap-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 cursor-pointer font-bold border-rose-200"
            >
              <LogOut className="w-4 h-4" /> Log Out & Switch Account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
