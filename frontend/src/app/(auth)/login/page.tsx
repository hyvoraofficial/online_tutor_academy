'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Lock, ShieldCheck, Users, GraduationCap, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/useAuthStore';
import { ROLES, UserRole } from '@/config/roles';
import { ScholarBLogo } from '@/components/shared/ScholarBLogo';
import { useToast } from '@/providers/ToastProvider';

const PORTAL_OPTIONS: Array<{ role: UserRole; label: string; desc: string; icon: any }> = [
  { role: 'ACADEMY_ADMIN', label: 'Admin', desc: 'Management & Operations', icon: ShieldCheck },
  { role: 'TEACHER', label: 'Tutor', desc: 'Classes, Progress & Earnings', icon: Users },
  { role: 'STUDENT', label: 'Student', desc: 'Learning, Wallet & Career', icon: GraduationCap },
];

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuthStore();
  const { showToast } = useToast();

  const returnUrl = searchParams.get('returnUrl') || '';
  const initialRoleParam = searchParams.get('role') as UserRole | null;

  const [selectedRole, setSelectedRole] = React.useState<UserRole>(() => {
    if (initialRoleParam && PORTAL_OPTIONS.some((p) => p.role === initialRoleParam)) {
      return initialRoleParam;
    }
    if (returnUrl.startsWith('/tutor') || returnUrl.startsWith('/teacher')) return 'TEACHER';
    if (returnUrl.startsWith('/student')) return 'STUDENT';
    return 'ACADEMY_ADMIN';
  });

  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await authService.login(email.trim(), password, selectedRole);
      login(res.user, res.role, res.token);
      sessionStorage.setItem('auth-user', JSON.stringify(res.user));
      sessionStorage.setItem('auth-role', res.role);
      sessionStorage.setItem('auth-token', res.token);
      localStorage.setItem('auth-user', JSON.stringify(res.user));
      localStorage.setItem('auth-role', res.role);
      localStorage.setItem('auth-token', res.token);

      showToast(`Signed in to ${ROLES[res.role].name}`, 'success');
      const target =
        returnUrl && !returnUrl.startsWith('/super-admin') && !returnUrl.startsWith('/parent')
          ? returnUrl
          : ROLES[res.role].landingPath;
      router.push(target);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Invalid credentials. Please verify your email and password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="sb-auth-page min-h-screen flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link href="/">
            <ScholarBLogo />
          </Link>
        </div>

        <div className="sb-card p-6 sm:p-8">
          <div className="text-center">
            <h1 className="text-xl font-bold text-[#323f44]">Sign in to ScholarB Academy</h1>
            <p className="mt-1 text-xs text-slate-500">
              Select your portal and enter your registered credentials.
            </p>
          </div>

          {/* Exactly Three Primary Portals — Zero Super Admin / Parent */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {PORTAL_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedRole === opt.role;
              return (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => setSelectedRole(opt.role)}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#ff006e] bg-[#fff0f6] text-[#323f44] shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#ff006e]' : 'text-slate-400'}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight">{opt.label}</div>
                    <div className="truncate text-[10px] text-slate-500">{opt.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Email or User ID
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@scholarb.com"
                  className="sb-focus w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">Password</label>
                <Link href="/reset-password" className="text-xs font-medium text-[#ff006e] hover:text-[#e50063]">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="sb-focus w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="sb-gradient-cta flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-all disabled:opacity-60 cursor-pointer"
            >
              {isLoading ? 'Signing in...' : `Sign in to ${ROLES[selectedRole].name}`}
              {!isLoading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            New family?{' '}
            <Link href="/book-demo" className="font-semibold text-[#ff006e] hover:text-[#e50063]">
              Book a free demo session
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<div className="sb-auth-page min-h-screen" />}>
      <LoginFormContent />
    </React.Suspense>
  );
}
