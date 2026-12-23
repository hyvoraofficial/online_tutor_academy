'use client';

import * as React from 'react';
import { useAuthStore, UserSession } from '@/store/useAuthStore';
import { UserRole } from '@/config/roles';

import { SESSION_COOKIE_NAME, setAuthCookie, apiFetch } from '@/config/api.config';
function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const nameEQ = name + '=';
  const ca = document.cookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i].trim();
    if (c.indexOf(nameEQ) === 0) {
      const val = c.substring(nameEQ.length, c.length);
      if (val && val !== 'null' && val !== 'undefined') return val;
    }
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { login, logout } = useAuthStore();
  const [isInitializing, setIsInitializing] = React.useState(true);

  React.useEffect(() => {
    const syncSession = () => {
      let token = getCookie(SESSION_COOKIE_NAME) || sessionStorage.getItem('auth-token') || localStorage.getItem('auth-token');
      const storedUser = sessionStorage.getItem('auth-user') || localStorage.getItem('auth-user');
      const storedRole = sessionStorage.getItem('auth-role') || localStorage.getItem('auth-role');

      if (!token && storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser);
          if (parsedUser.token) token = parsedUser.token;
        } catch (e) {}
      }

      if (token && storedUser && storedRole && storedRole !== 'SUPER_ADMIN') {
        try {
          const user = JSON.parse(storedUser) as UserSession;
          const role = storedRole as UserRole;
          setAuthCookie(token, 900);
          sessionStorage.setItem('auth-token', token);
          localStorage.setItem('auth-token', token);
          login(user, role, token);

          // Silently refresh cached profile from the database so name/email changes appear immediately
          apiFetch('/auth/me')
            .then((res) => (res.ok ? res.json() : null))
            .then((body) => {
              const fresh = body?.data ?? body;
              if (fresh && fresh.id && fresh.firstName !== undefined) {
                const updatedUser: UserSession = {
                  ...user,
                  firstName: fresh.firstName,
                  lastName: fresh.lastName ?? '',
                  email: fresh.email ?? user.email,
                };
                if (
                  updatedUser.firstName !== user.firstName ||
                  updatedUser.lastName !== user.lastName ||
                  updatedUser.email !== user.email
                ) {
                  sessionStorage.setItem('auth-user', JSON.stringify(updatedUser));
                  localStorage.setItem('auth-user', JSON.stringify(updatedUser));
                  login(updatedUser, role, token!);
                }
              }
            })
            .catch(() => {});
        } catch (err) {
          console.error('Failed to restore authentication session:', err);
          logout();
        }
      } else {
        logout();
      }
      setIsInitializing(false);
    };

    syncSession();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'auth-user' || e.key === 'auth-token' || e.key === 'auth-role') {
        syncSession();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [login, logout]);

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f7f7]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-4 border-[#ff006e] border-t-transparent animate-spin" />
          <p className="text-sm font-semibold text-slate-500 animate-pulse">Initializing Portal Session...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
