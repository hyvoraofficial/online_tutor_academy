'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as LucideIcons from 'lucide-react';
import { LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useTenantStore } from '@/store/useTenantStore';
import { authService } from '@/services/auth.service';
import { clearAuthStorage } from '@/config/api.config';
import { NAVIGATION_ITEMS, FINANCE_NAVIGATION_ITEMS, isFinanceAccount } from '@/config/navigation';
import { ScholarBLogo } from './ScholarBLogo';

export interface SidebarProps {
  onClose?: () => void;
  isMobileDrawer?: boolean;
  floatingMode?: boolean;
}

export function Sidebar({ onClose, isMobileDrawer = false, floatingMode = false }: SidebarProps = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const { role, user, token, logout } = useAuthStore();
  const { settings } = useTenantStore();

  const isFinance = role === 'ACADEMY_ADMIN' && isFinanceAccount(user?.email);
  const menuItems = role
    ? isFinance
      ? FINANCE_NAVIGATION_ITEMS
      : NAVIGATION_ITEMS[role] || []
    : [];

  const getPortalLabel = () => {
    if (role === 'TEACHER' || pathname?.startsWith('/tutor') || pathname?.startsWith('/teacher')) return 'Tutor';
    if (role === 'STUDENT' || pathname?.startsWith('/student')) return 'Student';
    if (isFinance) return 'Finance';
    return 'Admin';
  };

  const handleLogout = async () => {
    if (onClose) onClose();
    if (token) {
      await authService.logout(token).catch(() => {});
    }
    logout();
    clearAuthStorage();
    router.push('/login');
  };

  // Exact Hyvora-One curved floating sidebar for Ice & Water themes
  if (floatingMode) {
    return (
      <aside
        className="sb-sidebar flex h-full w-64 shrink-0 flex-col overflow-hidden rounded-[20px] border border-white/20 text-white shadow-[0_12px_32px_rgba(8,24,48,0.22)] backdrop-blur-xl select-none"
        style={{ background: 'var(--sidebar)' }}
      >
        {isMobileDrawer && (
          <div className="flex items-center justify-between border-b border-white/12 px-4 py-3.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-white/25 bg-white/15 text-sm font-bold text-white">
                SB
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-white leading-tight">ScholarB Academy</p>
                <p className="truncate text-[10px] text-white/70 uppercase tracking-wider">{getPortalLabel()} Portal</p>
              </div>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/20 bg-white/10 text-white cursor-pointer"
                aria-label="Close menu"
              >
                <LucideIcons.X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3.5 py-4 flex flex-col gap-1.5 scrollbar-thin">
          {menuItems.map((item, idx) => {
            const portalRoots = ['/admin', '/student', '/tutor', '/teacher'];
            const isActive =
              pathname === item.href ||
              (!portalRoots.includes(item.href) &&
                pathname.startsWith(item.href + '/'));
            const LucideIcon = (LucideIcons as any)[item.icon] || LucideIcons.BookOpen;

            return (
              <Link
                key={`${item.href}-${idx}`}
                href={item.href}
                onClick={() => {
                  if (onClose) onClose();
                }}
                className={`relative flex min-h-[44px] items-center justify-between gap-2 overflow-hidden rounded-[12px] px-3.5 py-3 text-xs font-bold transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'hyvora-sidebar-glow border border-white/28 bg-[var(--sidebar-active)] text-white'
                    : 'border border-transparent text-white/85 hover:bg-white/12 hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <LucideIcon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.title}</span>
                </span>
                {item.badge && (
                  <span className="rounded-full bg-white/18 px-2 py-0.5 text-[10px] font-semibold text-white shrink-0">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-white/12 p-3 shrink-0">
          <div className="flex items-center gap-2.5 rounded-[12px] border border-white/15 bg-white/10 px-2.5 py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--accent)] text-xs font-bold text-white uppercase">
              {user?.firstName ? user.firstName.substring(0, 1) : 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white leading-tight">
                {user ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User'}
              </p>
              <p className="truncate text-[10px] text-white/70">{user?.email || ''}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-[12px] border border-white/20 bg-white/10 px-3 py-2 text-[13px] font-semibold text-white transition hover:bg-white/18 active:scale-[0.97] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    );
  }

  // Classic ScholarB sidebar (unchanged)
  return (
    <aside className={`sb-sidebar w-64 border-r border-slate-200 bg-white flex flex-col h-screen shrink-0 select-none shadow-xs ${isMobileDrawer ? 'relative' : 'sticky top-0'}`}>
      <div className="sb-sidebar-header h-16 border-b border-slate-200 flex items-center justify-between gap-2 px-4 shrink-0 bg-white">
        <div className="min-w-0">
          <ScholarBLogo />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="sb-portal-badge inline-flex items-center text-[9px] font-bold text-[#ff006e] bg-[#fff0f6] border border-[#ffc2dc] px-2 py-0.5 rounded-full uppercase tracking-wider leading-none">
            {getPortalLabel()}
          </span>
          {isMobileDrawer && onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition-colors lg:hidden cursor-pointer"
              aria-label="Close menu"
            >
              <LucideIcons.X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-6 flex flex-col gap-1.5 scrollbar-thin">
        {menuItems.map((item, idx) => {
          const portalRoots = ['/admin', '/student', '/tutor', '/teacher'];
          const isActive =
            pathname === item.href ||
            (!portalRoots.includes(item.href) &&
              pathname.startsWith(item.href + '/'));
          const LucideIcon = (LucideIcons as any)[item.icon] || LucideIcons.BookOpen;

          return (
            <Link
              key={`${item.href}-${idx}`}
              href={item.href}
              onClick={() => {
                if (onClose) onClose();
              }}
              className={`sb-nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? 'sb-nav-active bg-primary/10 text-primary border border-primary/20 shadow-xs'
                  : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
              }`}
            >
              <LucideIcon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary' : 'text-slate-600'}`}
                style={isActive ? { color: settings?.primaryColor } : undefined}
              />
              <span className="truncate">{item.title}</span>
              {item.badge && (
                <span
                  className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary"
                  style={{ backgroundColor: `${settings?.primaryColor}15`, color: settings?.primaryColor }}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="sb-sidebar-footer p-4 border-t border-slate-200 bg-slate-50/80 shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 border border-primary/30 uppercase">
            {user?.firstName ? user.firstName.substring(0, 1) : 'U'}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-xs truncate text-slate-900">
              {user ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User Profile'}
            </span>
            <span className="text-[10px] font-semibold text-slate-600 truncate">
              {user?.email || ''}
            </span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
          title="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
