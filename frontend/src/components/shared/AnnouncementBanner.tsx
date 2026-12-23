'use client';

import * as React from 'react';
import Link from 'next/link';
import { Megaphone, CheckCircle2, X } from 'lucide-react';
import { apiFetch } from '@/config/api.config';
import { useAuthStore } from '@/store/useAuthStore';

export function AnnouncementBanner() {
  const { user, role } = useAuthStore();
  const [announcements, setAnnouncements] = React.useState<any[]>([]);
  const [dismissedIds, setDismissedIds] = React.useState<Set<string>>(new Set());

  const announcementsHref =
    role === 'ACADEMY_ADMIN'
      ? '/admin/announcements'
      : role === 'TEACHER'
      ? '/tutor/announcements'
      : '/student/announcements';

  const load = React.useCallback(() => {
    if (!user) return;
    apiFetch('/communication/announcements/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (!body) return;
        const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
        setAnnouncements(rows);
      })
      .catch(() => {});
  }, [user]);

  React.useEffect(() => {
    load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, [load]);

  // Prioritize latest unread announcement; otherwise show none once acknowledged/dismissed
  const activeItem = announcements.find(
    (a) => !a.isRead && !a.acknowledgedAt && !dismissedIds.has(a.id),
  );

  if (!activeItem) return null;

  const handleAck = async () => {
    try {
      const r = await apiFetch(`/communication/announcements/${activeItem.id}/acknowledge`, {
        method: 'POST',
      });
      if (r.ok) {
        setAnnouncements((prev) =>
          prev.map((x) =>
            x.id === activeItem.id ? { ...x, isRead: true, acknowledgedAt: new Date().toISOString() } : x,
          ),
        );
      }
    } catch {}
  };

  return (
    <div
      className={`border-b px-3 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 ${
        activeItem.priority === 'high'
          ? 'bg-[#fff0f6] border-[#ffc2dc] text-[#323f44]'
          : 'bg-slate-50 border-slate-200 text-[#323f44]'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] px-2 py-0.5 text-[10px] font-bold uppercase text-white shrink-0">
          <Megaphone className="h-3 w-3" /> Notice
        </span>
        <div className="min-w-0">
          <span className="font-bold text-[#323f44] mr-1.5">{activeItem.title}</span>
          <span className="text-slate-600 line-clamp-1 sm:inline hidden">
            — {activeItem.body}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={handleAck}
          className="inline-flex items-center gap-1 rounded-full bg-white border border-emerald-200 hover:bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 cursor-pointer"
        >
          <CheckCircle2 className="h-3 w-3" /> Mark Read
        </button>
        <Link
          href={announcementsHref}
          className="text-[11px] font-bold text-[#ff006e] hover:underline whitespace-nowrap"
        >
          View All
        </Link>
        <button
          onClick={() => setDismissedIds((prev) => new Set(prev).add(activeItem.id))}
          className="p-1 text-slate-400 hover:text-[#323f44] cursor-pointer"
          aria-label="Dismiss banner"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
