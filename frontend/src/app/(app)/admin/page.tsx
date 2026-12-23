'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  RefreshCw,
  ArrowRight,
  GraduationCap,
  Users,
  BookOpen,
  Wallet,
  HandCoins,
  Megaphone,
  ShoppingBag,
  Briefcase,
  ShieldCheck,
} from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { walletEcoApi, formatInrMinor } from '@/services/wallet-ecosystem-api';
import { courseService } from '@/services/course.service';
import { useToast } from '@/providers/ToastProvider';

export default function AdminExecutiveDashboardPage() {
  const { showToast } = useToast();
  const [exec, setExec] = React.useState<any>(null);
  const [walletDash, setWalletDash] = React.useState<any>(null);
  const [coursesCount, setCoursesCount] = React.useState<number>(0);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [ex, wd, cr] = await Promise.all([
        scholarbApi.getExecutive().catch(() => null),
        walletEcoApi.getWalletDashboard().catch(() => null),
        courseService.findAll('', 'all', 'all', 1, 100).catch(() => ({ courses: [], meta: { total: 0 } })),
      ]);
      setExec(ex);
      setWalletDash(wd);
      setCoursesCount(cr?.meta?.total ?? cr?.courses?.length ?? 0);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const bo = exec?.businessOverview || {};
  const ao = exec?.academicOperations || {};
  const cx = exec?.customerExperience || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <LayoutDashboard className="h-5 w-5 text-[#ff006e]" /> Executive Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Real-time database-backed overview of ScholarB Academy operations, academics, wallets &amp; sponsor funding.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#323f44] hover:border-[#ff006e] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading live dashboard metrics...</div>
      ) : (
        <>
          {/* Primary Institutional KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Active Students', value: bo.activeStudents ?? 0, href: '/admin/students', icon: GraduationCap },
              { label: 'Active Tutors', value: bo.activeTutors ?? 0, href: '/admin/tutors', icon: Users },
              { label: 'Courses & Skill Tracks', value: coursesCount, href: '/admin/courses', icon: BookOpen },
              { label: 'Student Wallets', value: walletDash ? `${walletDash.activeWallets} / ${walletDash.totalWallets}` : '—', href: '/admin/wallets', icon: Wallet },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <Link
                  key={k.label}
                  href={k.href}
                  className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#ff006e] transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{k.label}</span>
                    <Icon className="h-4 w-4 text-[#ff006e]" />
                  </div>
                  <div className="flex items-end justify-between">
                    <span className="text-2xl font-bold text-[#323f44]">{k.value}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Wallet & Sponsor Funding Strip */}
          {walletDash && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl bg-[#323f44] p-5 text-white">
                <div className="text-[11px] uppercase tracking-wider text-slate-300">Verified Sponsor Funding</div>
                <div className="mt-1.5 text-xl font-bold">{formatInrMinor(walletDash.totalVerifiedFundingMinor)}</div>
                <div className="mt-1 text-[11px] text-slate-300">Unallocated: {formatInrMinor(walletDash.totalUnallocatedFundingMinor)}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-[11px] text-slate-500">Allocated Student Credits</div>
                <div className="mt-1.5 text-xl font-bold text-[#323f44]">{formatInrMinor(walletDash.totalAllocatedMinor)}</div>
                <div className="mt-1 text-[11px] text-slate-400">Available: {formatInrMinor(walletDash.totalAvailableMinor)}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-[11px] text-slate-500">Utilized / Reserved</div>
                <div className="mt-1.5 text-xl font-bold text-[#ff006e]">{formatInrMinor(walletDash.totalUtilizedMinor)}</div>
                <div className="mt-1 text-[11px] text-amber-600">Reserved: {formatInrMinor(walletDash.totalReservedMinor)}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Ledger Reconciliation
                </div>
                <div className={`mt-1 text-xl font-bold ${walletDash.reconciliationStatus === 'BALANCED' ? 'text-emerald-600' : 'text-red-600'}`}>
                  {walletDash.reconciliationStatus}
                </div>
                <Link href="/admin/wallets" className="text-[11px] font-semibold text-[#ff006e] hover:underline">
                  Inspect Operational Ledger →
                </Link>
              </div>
            </div>
          )}

          {/* Operations & Quick Actions */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-[#323f44] mb-3">Academic &amp; Business Activity</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { label: 'Total Leads', value: bo.totalLeads ?? 0, href: '/admin/crm' },
                  { label: 'Pending Follow-Ups', value: bo.pendingFollowUps ?? 0, href: '/admin/crm' },
                  { label: 'Upcoming Demos', value: bo.upcomingDemos ?? 0, href: '/admin/demos' },
                  { label: 'Completed Sessions', value: ao.sessionsCompleted ?? 0, href: '/admin/scheduling' },
                  { label: 'Open Support Tickets', value: cx.openSupportTickets ?? 0, href: '/admin/support' },
                  { label: 'Pending Tasks', value: cx.pendingAutomationTasks ?? 0, href: '/admin/automation' },
                ].map((m) => (
                  <Link key={m.label} href={m.href} className="rounded-xl bg-slate-50 p-3 hover:bg-[#fff0f6] transition-colors">
                    <div className="text-[11px] text-slate-500">{m.label}</div>
                    <div className="mt-1 text-lg font-bold text-[#323f44]">{m.value}</div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-[#323f44] mb-3">Quick Actions</h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'Manage Courses', href: '/admin/courses', icon: BookOpen },
                  { label: 'Announcements', href: '/admin/announcements', icon: Megaphone },
                  { label: 'Sponsors & Grants', href: '/admin/sponsors', icon: HandCoins },
                  { label: 'Marketplace', href: '/admin/marketplace', icon: ShoppingBag },
                  { label: 'Hiring Partners', href: '/admin/career', icon: Briefcase },
                  { label: 'Student Directory', href: '/admin/students', icon: GraduationCap },
                ].map((a) => {
                  const Icon = a.icon;
                  return (
                    <Link
                      key={a.label}
                      href={a.href}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 font-semibold text-[#323f44] hover:border-[#ff006e] hover:text-[#ff006e] transition-colors"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#ff006e]" /> {a.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
