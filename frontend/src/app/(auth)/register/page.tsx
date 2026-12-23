'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import { ScholarBLogo } from '@/components/shared/ScholarBLogo';
import { scholarbApi } from '@/services/scholarb-api';
import { IANA_TIMEZONES, detectBrowserTimezone } from '@/lib/timezone-client';

export default function ParentEnquiryPage() {
  const [form, setForm] = React.useState({
    parentName: '',
    email: '',
    phone: '',
    studentName: '',
    studentGrade: 'Grade 9',
    curriculum: 'AP / IB / General',
    country: '',
    timezone: 'UTC',
    requiredSubjects: '',
    academicConcerns: '',
  });
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setForm((f) => ({ ...f, timezone: detectBrowserTimezone() }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await scholarbApi.submitPublicEnquiry({
        ...form,
        contactName: form.parentName,
        enquiryType: 'parent_admission',
        requiredSubjects: form.requiredSubjects
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setSubmitted(res?.lead?.leadNumber || 'Received');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sb-auth-page min-h-screen px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/"><ScholarBLogo /></Link>
          <Link href="/login" className="text-xs font-semibold text-teal-700 hover:text-teal-800">Sign In &rarr;</Link>
        </div>
        <div className="sb-card p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">Parent &amp; Student Enquiry</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tell us about your child&apos;s grade and subject goals. An academic coordinator will follow up shortly.
          </p>

          {submitted ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-lg font-bold text-emerald-900">Enquiry Submitted!</h2>
              <p className="mt-1 text-sm text-emerald-800">Reference ID: <span className="font-mono font-semibold">{submitted}</span></p>
              <Link href="/" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
                <ArrowLeft className="h-4 w-4" /> Return to ScholarB Home
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              {error && <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Parent / Guardian Name *</label>
                <input required value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Email *</label>
                <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Phone / WhatsApp</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Student Name *</label>
                <input required value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Grade Level</label>
                <select value={form.studentGrade} onChange={(e) => setForm({ ...form, studentGrade: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
                  {['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Preferred Timezone</label>
                <select value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
                  {IANA_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">Required Subjects (comma separated)</label>
                <input placeholder="e.g. Algebra, Physics, SAT Prep" value={form.requiredSubjects} onChange={(e) => setForm({ ...form, requiredSubjects: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">Academic Goals / Notes</label>
                <textarea rows={3} value={form.academicConcerns} onChange={(e) => setForm({ ...form, academicConcerns: e.target.value })} className="sb-focus w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <button disabled={submitting} className="sm:col-span-2 sb-gradient-cta rounded-lg py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-60">
                {submitting ? 'Submitting Enquiry...' : 'Submit Enquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
