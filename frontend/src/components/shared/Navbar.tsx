'use client';

import * as React from 'react';
import Link from 'next/link';
import { Sun, Moon, Bell, Megaphone, UserPlus, Menu } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuthStore } from '@/store/useAuthStore';
import { apiFetch } from '@/config/api.config';
import { isFinanceAccount } from '@/config/navigation';

export interface NavbarProps {
  onMenuClick?: () => void;
  floatingMode?: boolean;
}

export function Navbar({ onMenuClick, floatingMode = false }: NavbarProps = {}) {
  const { theme, setTheme } = useTheme();
  const { user, role } = useAuthStore();
  const [unreadCount, setUnreadCount] = React.useState(0);

  const isFinance = role === 'ACADEMY_ADMIN' && isFinanceAccount(user?.email);
  const isAcademyAdmin = role === 'ACADEMY_ADMIN' && !isFinance;
  const announcementsHref =
    role === 'ACADEMY_ADMIN'
      ? '/admin/announcements'
      : role === 'TEACHER'
      ? '/tutor/announcements'
      : '/student/announcements';

  const portalBadgeLabel =
    role === 'TEACHER'
      ? 'Tutor'
      : role === 'STUDENT'
      ? 'Student'
      : isFinance
      ? 'Finance'
      : 'Admin';

  const initials = user?.firstName
    ? `${user.firstName[0]}${user.lastName?.[0] || ''}`.toUpperCase()
    : 'U';

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    const loadUnread = () => {
      apiFetch('/communication/announcements/me')
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => {
          if (!active || !body) return;
          const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          setUnreadCount(rows.filter((a: any) => !a.isRead && !a.acknowledgedAt).length);
        })
        .catch(() => {});
    };
    loadUnread();
    const timer = setInterval(loadUnread, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);

  // Exact Hyvora-One curved floating top nav bar for Ice & Water themes
  if (floatingMode) {
    return (
      <header
        className="sb-navbar z-20 flex items-center justify-between gap-2 rounded-[18px] border border-white/20 px-3 py-2.5 text-white shadow-[0_8px_28px_rgba(8,24,48,0.18)] backdrop-blur-xl sm:px-4 shrink-0 select-none"
        style={{ background: 'var(--topbar)' }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-white/20 bg-white/10 text-white transition active:scale-[0.97] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <div className="hidden items-center gap-2.5 pr-2 lg:flex lg:w-60 lg:shrink-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-white/25 bg-white/15 text-sm font-bold text-white">
              SB
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold leading-tight text-white">ScholarB Academy</p>
              <p className="truncate text-[10px] text-white/70">{portalBadgeLabel} Portal</p>
            </div>
          </div>

          <Link
            href={announcementsHref}
            className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-white/20 bg-white/12 px-3.5 text-[13px] font-medium text-white backdrop-blur-md transition hover:bg-white/18 shrink-0"
          >
            <Megaphone className="h-4 w-4 shrink-0 text-white/90" />
            <span>Announcements</span>
            {unreadCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E5533D] px-1.5 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isAcademyAdmin && (
            <Link
              href="/admin/admissions"
              className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-[var(--accent)] px-3.5 text-[12px] font-semibold text-white shadow-sm transition hover:brightness-110 shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              <span className="hidden md:inline">New Admission</span>
            </Link>
          )}

          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-white/20 bg-white/12 text-white backdrop-blur-md transition hover:bg-white/18 active:scale-[0.97] cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-white" />}
          </button>

          <Link
            href={announcementsHref}
            className="relative flex h-10 w-10 items-center justify-center rounded-[12px] border border-white/20 bg-white/12 text-white backdrop-blur-md transition hover:bg-white/18 active:scale-[0.97]"
            title="View Announcements & Notifications"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E5533D] px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </Link>

          <div className="flex items-center gap-2 rounded-[12px] border border-white/15 bg-white/10 px-2 py-1 backdrop-blur-md">
            <div className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#2E91DD] text-xs font-bold text-white">
              {initials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[130px] truncate text-xs font-semibold leading-tight text-white">
                {user ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User'}
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wide text-white/75">
                {portalBadgeLabel}
              </p>
            </div>
          </div>
        </div>
      </header>
    );
  }

  // Classic ScholarB top navbar (unchanged)
  return (
    <header className="sb-navbar h-16 border-b border-slate-200 bg-white flex items-center justify-between px-3 sm:px-6 lg:px-8 shrink-0 select-none shadow-xs gap-2">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 lg:hidden cursor-pointer shrink-0 transition-colors"
            aria-label="Open navigation menu"
            title="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <Link
          href={announcementsHref}
          className="inline-flex items-center gap-2 rounded-full border border-[#ffc2dc] bg-[#fff0f6] hover:bg-[#ff006e] text-[#ff006e] hover:text-white px-3.5 py-2 text-xs font-bold transition-colors shrink-0 shadow-xs"
        >
          <Megaphone className="w-4 h-4 shrink-0" />
          <span>Announcements</span>
          {unreadCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff006e] text-white text-[10px] font-bold">
              {unreadCount}
            </span>
          )}
        </Link>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {isAcademyAdmin && (
          <Link
            href="/admin/admissions"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 px-4 rounded-full bg-[#ff006e] hover:bg-[#e50063] text-white text-xs font-bold shadow-xs transition-colors shrink-0"
          >
            <UserPlus className="w-4 h-4" /> <span className="hidden md:inline">New Admission</span>
          </Link>
        )}

        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#323f44]" />}
        </button>

        <Link
          href={announcementsHref}
          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors relative cursor-pointer"
          title="View Announcements & Notifications"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ff006e]" />
          )}
        </Link>

        <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-3 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-[#fff0f6] text-[#ff006e] font-bold text-xs flex items-center justify-center border border-[#ffc2dc] uppercase shrink-0">
            {user?.firstName ? user.firstName.substring(0, 1) : 'U'}
          </div>
          <div className="flex flex-col hidden md:flex">
            <span className="text-xs font-bold text-[#323f44]">
              {user ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User Profile'}
            </span>
            <span className="text-[10px] font-semibold text-slate-500">
              {user?.email || ''}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
