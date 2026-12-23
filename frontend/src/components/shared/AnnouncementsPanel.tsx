'use client';

import * as React from 'react';
import { Megaphone, Plus, CheckCircle2, RefreshCw } from 'lucide-react';
import { apiFetch, getApiErrorMessage } from '@/config/api.config';
import { courseService, Course } from '@/services/course.service';
import { useToast } from '@/providers/ToastProvider';

async function parseJson<T>(res: Response, fallback: string): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(getApiErrorMessage(body, fallback));
  return (body?.data !== undefined ? body.data : body) as T;
}

const ADMIN_AUDIENCES = [
  { value: 'ALL_USERS', label: 'All Staff, Tutors & Students' },
  { value: 'TUTORS_AND_STUDENTS', label: 'Both Tutors & Students' },
  { value: 'ALL_STUDENTS', label: 'All Students Only' },
  { value: 'ALL_TUTORS', label: 'All Tutors & Instructors Only' },
  { value: 'ALL_STAFF', label: 'All Staff & Administrators' },
  { value: 'COURSE', label: 'Students in a Specific Course' },
];

const TUTOR_AUDIENCES = [
  { value: 'ALL_STUDENTS', label: 'All Students' },
  { value: 'COURSE', label: 'Students in a Specific Course' },
];

export function AnnouncementsPanel({
  role,
}: {
  role: 'ADMIN' | 'TUTOR' | 'STUDENT';
}) {
  const { showToast } = useToast();
  const canPublish = role === 'ADMIN' || role === 'TUTOR';
  const audiences = role === 'ADMIN' ? ADMIN_AUDIENCES : TUTOR_AUDIENCES;

  const [items, setItems] = React.useState<any[]>([]);
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);
  const [form, setForm] = React.useState({
    title: '',
    body: '',
    priority: 'normal',
    audienceType: role === 'ADMIN' ? 'ALL_USERS' : 'ALL_STUDENTS',
    courseId: '',
    requiresAck: true,
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = canPublish
        ? '/communication/announcements/managed'
        : '/communication/announcements/me';
      const data = await apiFetch(endpoint).then((r) =>
        parseJson<any[]>(r, 'Failed to load announcements.'),
      );
      setItems(data || []);
      if (canPublish) {
        const cr = await courseService.findAll('', 'all', 'all', 1, 100);
        setCourses(cr.courses || []);
      }
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [canPublish, showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handlePublish = async () => {
    if (!form.title.trim() || !form.body.trim()) {
      showToast('Please enter both title and message.', 'error');
      return;
    }
    if (form.audienceType === 'COURSE' && !form.courseId) {
      showToast('Please select a target course.', 'error');
      return;
    }
    try {
      const res: any = await apiFetch('/communication/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title.trim(),
          body: form.body.trim(),
          priority: form.priority,
          audienceType: form.audienceType,
          audienceFilter: form.audienceType === 'COURSE' ? { courseId: form.courseId } : {},
          requiresAck: form.requiresAck,
          publishNow: true,
        }),
      }).then((r) => parseJson<any>(r, 'Failed to publish announcement.'));
      showToast(`Announcement published to ${res.recipientCount ?? 0} recipient(s).`, 'success');
      setShowForm(false);
      setForm({
        title: '',
        body: '',
        priority: 'normal',
        audienceType: role === 'ADMIN' ? 'ALL_USERS' : 'ALL_STUDENTS',
        courseId: '',
        requiresAck: true,
      });
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleAck = async (id: string) => {
    try {
      await apiFetch(`/communication/announcements/${id}/acknowledge`, {
        method: 'POST',
      }).then((r) => parseJson<any>(r, 'Failed to acknowledge announcement.'));
      showToast('Marked as read & acknowledged.', 'success');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <Megaphone className="h-5 w-5 text-[#ff006e]" /> Announcements &amp; Broadcasts
          </h1>
          <p className="text-xs text-slate-500">
            {role === 'ADMIN'
              ? 'Publish announcements to all staff, tutors & students, both tutors & students, or specific courses.'
              : role === 'TUTOR'
              ? 'Post announcements to all students or students enrolled in a specific course.'
              : 'Stay updated with announcements from ScholarB Academy administrators and your tutors.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44] hover:border-[#ff006e] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          {canPublish && (
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> New Announcement
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading announcements...</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
          No announcements yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#ff006e]">
                      {String(a.audienceType || 'ALL_USERS').replace(/_/g, ' ')}
                    </span>
                    {a.priority === 'high' && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                        High Priority
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">
                      {a.publishedAt ? new Date(a.publishedAt).toLocaleString() : a.status}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-[#323f44]">{a.title}</h3>
                </div>
                {canPublish ? (
                  <div className="text-right text-[11px] text-slate-500">
                    <div>Recipients: <strong className="text-[#323f44]">{a.totalRecipients}</strong></div>
                    <div>Read: {a.readCount} · Ack: {a.acknowledgedCount}</div>
                  </div>
                ) : a.acknowledgedAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged
                  </span>
                ) : (
                  <button
                    onClick={() => handleAck(a.id)}
                    className="rounded-full bg-[#ff006e] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#e50063] cursor-pointer"
                  >
                    Mark Read &amp; Acknowledge
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{a.body}</p>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Publish New Announcement</h3>
            <div className="space-y-3">
              <input
                placeholder="Announcement title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={form.audienceType}
                  onChange={(e) => setForm({ ...form, audienceType: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {audiences.map((aud) => (
                    <option key={aud.value} value={aud.value}>{aud.label}</option>
                  ))}
                </select>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="normal">Normal Priority</option>
                  <option value="high">High Priority</option>
                </select>
              </div>
              {form.audienceType === 'COURSE' && (
                <select
                  value={form.courseId}
                  onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="">Select target course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                  ))}
                </select>
              )}
              <textarea
                placeholder="Write announcement details..."
                rows={5}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowForm(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handlePublish}
                className="rounded-full bg-[#ff006e] px-5 py-2 text-xs font-semibold text-white hover:bg-[#e50063] cursor-pointer"
              >
                Publish Announcement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
