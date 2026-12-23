'use client';

import * as React from 'react';
import Link from 'next/link';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { ScholarBLogo } from '@/components/shared/ScholarBLogo';
import { scholarbApi } from '@/services/scholarb-api';
import { IANA_TIMEZONES, detectBrowserTimezone } from '@/lib/timezone-client';

export default function BookDemoPage() {
  const [form, setForm] = React.useState({
    parentName: '',
    parentEmail: '',
    parentPhone: '',
    studentName: '',
    grade: 'Grade 10',
    curriculum: 'AP',
    scheduledStartAt: '',
    durationMinutes: 30,
    originTimezone: 'UTC',
  });
  const [submitting, setSubmitting] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setForm((f) => ({ ...f, originTimezone: detectBrowserTimezone() }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await scholarbApi.submitPublicDemo({
        ...form,
        scheduledStartAt: new Date(form.scheduledStartAt).toISOString(),
      });
      setDone(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/"><ScholarBLogo /></Link>
          <Link href="/login" className="text-xs font-semibold text-teal-700 hover:text-teal-800">Portal Sign In &rarr;</Link>
        </div>
        <div className="sb-card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Book a Free Demo Session</h1>
              <p className="text-xs text-slate-500">Select your preferred time in your local timezone.</p>
            </div>
          </div>

          {done ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-lg font-bold text-emerald-900">Demo Request Received!</h2>
              <p className="mt-1 text-sm text-emerald-800">Our coordinator will match a specialist tutor and confirm your session.</p>
              <Link href="/" className="mt-5 inline-block text-sm font-semibold text-teal-700">Return Home</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              {error && <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Parent Name *</label>
                <input required value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Parent Email *</label>
                <input type="email" required value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Student Name *</label>
                <input required value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Grade *</label>
                <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
                  {['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Preferred Date &amp; Time *</label>
                <input type="datetime-local" required value={form.scheduledStartAt} onChange={(e) => setForm({ ...form, scheduledStartAt: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Timezone</label>
                <select value={form.originTimezone} onChange={(e) => setForm({ ...form, originTimezone: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
                  {IANA_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </div>
              <button disabled={submitting} className="sm:col-span-2 sb-gradient-cta rounded-lg py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-60">
                {submitting ? 'Booking...' : 'Request Demo Session'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
