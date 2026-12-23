'use client';

import * as React from 'react';
import { CalendarDays, Clock, Video, User, RefreshCw, Globe, CalendarClock, X } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { apiFetch, safeExternalUrl } from '@/config/api.config';
import { useToast } from '@/providers/ToastProvider';
import { Badge } from '@/components/ui/Badge';

const TZ_OPTIONS = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Dubai',
  'Asia/Singapore',
];

export default function StudentCalendarPage() {
  const { showToast } = useToast();
  const [timezone, setTimezone] = React.useState('Asia/Kolkata');
  const [sessions, setSessions] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [rescheduleTarget, setRescheduleTarget] = React.useState<any>(null);
  const [proposedStart, setProposedStart] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && TZ_OPTIONS.includes(detected)) {
        setTimezone(detected);
      }
    } catch {}
  }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const rows = await scholarbApi.getCalendar(timezone);
      setSessions(Array.isArray(rows) ? rows : []);
    } catch (e: any) {
      showToast(e.message || 'Failed to load calendar.', 'error');
    } finally {
      setLoading(false);
    }
  }, [timezone, showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const now = Date.now();
  const upcoming = sessions.filter(
    (s) => new Date(s.scheduledEndAt || s.scheduledStartAt).getTime() >= now && s.status !== 'completed' && s.status !== 'cancelled',
  );
  const past = sessions.filter((s) => !upcoming.includes(s));

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !proposedStart) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/sessions/${rescheduleTarget.id}/reschedule`, {
        method: 'POST',
        body: JSON.stringify({
          proposedStartAt: new Date(proposedStart).toISOString(),
          reason: reason.trim() || 'Requested from student calendar',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error?.message || body?.message || 'Could not request reschedule.');
      showToast('Reschedule request sent to your tutor and academic team.', 'success');
      setRescheduleTarget(null);
      setProposedStart('');
      setReason('');
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const renderSessionCard = (s: any, isUpcoming: boolean) => {
    const meetingHref = safeExternalUrl(s.meetingUrl);
    const tutorName = s.teacher?.user
      ? `${s.teacher.user.firstName || ''} ${s.teacher.user.lastName || ''}`.trim()
      : 'Assigned Tutor';
    const startLabel =
      typeof s.displayStart === 'string'
        ? s.displayStart
        : s.displayStart?.formatted || new Date(s.scheduledStartAt).toLocaleString();
    const endLabel =
      typeof s.displayEnd === 'string'
        ? s.displayEnd
        : s.displayEnd?.localTime || new Date(s.scheduledEndAt).toLocaleTimeString();

    return (
      <div
        key={s.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-[#ff006e] transition-colors flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#ff006e]">
              {s.subject?.name || s.sessionType || 'Tutoring Session'}
            </span>
            <Badge
              variant={
                s.status === 'completed'
                  ? 'success'
                  : s.status === 'cancelled'
                  ? 'error'
                  : 'info'
              }
            >
              {s.status}
            </Badge>
          </div>
          <h3 className="text-base font-bold text-[#323f44]">{s.title}</h3>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#ff006e]" />
              {startLabel} {s.displayEnd ? `– ${endLabel}` : ''} ({s.viewerTimezone || timezone})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-slate-500" /> {tutorName}
            </span>
            <span className="text-slate-500">{s.scheduledDurationMinutes || 60} min</span>
          </div>
          {s.academicNote?.topicsCovered && (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <strong>Topics covered:</strong> {s.academicNote.topicsCovered}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isUpcoming && meetingHref && (
            <a
              href={meetingHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-bold text-white transition-colors"
            >
              <Video className="h-3.5 w-3.5" /> Join Class
            </a>
          )}
          {isUpcoming && (
            <button
              type="button"
              onClick={() => {
                setRescheduleTarget(s);
                setProposedStart('');
                setReason('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 hover:border-[#ff006e] bg-white px-3.5 py-2 text-xs font-bold text-[#323f44] hover:text-[#ff006e] cursor-pointer"
            >
              <CalendarClock className="h-3.5 w-3.5" /> Reschedule
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <CalendarDays className="h-5 w-5 text-[#ff006e]" /> My Calendar &amp; Scheduled Classes
          </h1>
          <p className="text-xs text-slate-500">
            Your live tutoring sessions, workshops, and class history in your selected time zone.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#323f44]">
            <Globe className="h-3.5 w-3.5 text-[#ff006e]" />
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer font-semibold text-xs"
            >
              {TZ_OPTIONS.map((tz) => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#323f44] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Upcoming Sessions</span>
          <div className="text-2xl font-black text-[#323f44] mt-1">{upcoming.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Completed / Past</span>
          <div className="text-2xl font-black text-[#323f44] mt-1">{past.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Display Time Zone</span>
          <div className="text-base font-bold text-[#ff006e] mt-1.5">{timezone}</div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs font-semibold text-slate-500">
          Loading your class schedule...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
              Upcoming Classes ({upcoming.length})
            </h2>
            {upcoming.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No upcoming tutoring sessions scheduled yet. Sessions assigned by your tutor or admin will appear here automatically.
              </div>
            ) : (
              upcoming.map((s) => renderSessionCard(s, true))
            )}
          </div>

          {past.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                Past &amp; Completed Classes ({past.length})
              </h2>
              {past.map((s) => renderSessionCard(s, false))}
            </div>
          )}
        </div>
      )}

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form onSubmit={submitReschedule} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#323f44]">Request Reschedule</h3>
              <button type="button" onClick={() => setRescheduleTarget(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Session: <strong className="text-[#323f44]">{rescheduleTarget.title}</strong>
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Preferred New Date &amp; Time *</label>
              <input
                type="datetime-local"
                required
                value={proposedStart}
                onChange={(e) => setProposedStart(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Reason</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Share a brief reason for rescheduling..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
                {submitting ? 'Sending...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
