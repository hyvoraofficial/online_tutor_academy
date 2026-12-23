'use client';

import * as React from 'react';
import Link from 'next/link';
import { Sun, Moon, Bell, Megaphone, UserPlus, Menu } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/Button';
import { apiFetch } from '@/config/api.config';

export interface NavbarProps {
  onMenuClick?: () => void;
}

export function Navbar({ onMenuClick }: NavbarProps = {}) {
  const { theme, setTheme } = useTheme();
  const { user, role } = useAuthStore();
  const [unreadCount, setUnreadCount] = React.useState(0);

  const isAcademyAdmin = role === 'ACADEMY_ADMIN';
  const announcementsHref =
    role === 'ACADEMY_ADMIN'
      ? '/admin/announcements'
      : role === 'TEACHER'
      ? '/tutor/announcements'
      : '/student/announcements';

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

  return (
    <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-3 sm:px-6 lg:px-8 shrink-0 select-none shadow-xs gap-2">
      {/* Left Side: Mobile Hamburger Menu & Announcements Button */}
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

      {/* Right Side: New Admission (Admin), Theme, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {isAcademyAdmin && (
          <Link
            href="/admin/admissions"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 px-4 rounded-full bg-[#ff006e] hover:bg-[#e50063] text-white text-xs font-bold shadow-xs transition-colors shrink-0"
          >
            <UserPlus className="w-4 h-4" /> <span className="hidden md:inline">New Admission</span>
          </Link>
        )}

        {/* Theme Toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#323f44]" />}
        </button>

        {/* Notifications Bell -> Announcements */}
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

        {/* Active Profile Info */}
        <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-3 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-[#fff0f6] text-[#ff006e] font-bold text-xs flex items-center justify-center border border-[#ffc2dc] uppercase shrink-0">
            {user?.firstName ? user.firstName.substring(0, 1) : 'U'}
          </div>
          <div className="flex flex-col hidden md:flex">
            <span className="text-xs font-bold text-[#323f44]">
              {user ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User Profile'}
            </span>
            <span className="text-[10px] font-semibold text-slate-500 truncate">
              {user?.email || ''}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
