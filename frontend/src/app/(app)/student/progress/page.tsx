'use client';

import * as React from 'react';
import { TrendingUp, BookOpenCheck, Target, FileBarChart2, CheckCircle2, RefreshCw, CalendarCheck } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { apiFetch } from '@/config/api.config';
import { useToast } from '@/providers/ToastProvider';
import { Badge } from '@/components/ui/Badge';

export default function StudentProgressPage() {
  const { showToast } = useToast();
  const [enrollments, setEnrollments] = React.useState<any[]>([]);
  const [plans, setPlans] = React.useState<any[]>([]);
  const [reports, setReports] = React.useState<any[]>([]);
  const [sessions, setSessions] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [enr, pl, repRes, cal] = await Promise.all([
        walletEcoApi.listMyEnrollments().catch(() => []),
        scholarbApi.listLearningPlans().catch(() => []),
        apiFetch('/progress/reports')
          .then((r) => (r.ok ? r.json() : null))
          .then((b) => (Array.isArray(b?.data) ? b.data : Array.isArray(b) ? b : []))
          .catch(() => []),
        scholarbApi.getCalendar('Asia/Kolkata').catch(() => []),
      ]);
      setEnrollments(Array.isArray(enr) ? enr : []);
      setPlans(Array.isArray(pl) ? pl : []);
      setReports(Array.isArray(repRes) ? repRes : []);
      setSessions(Array.isArray(cal) ? cal : []);
    } catch (e: any) {
      showToast(e.message || 'Failed to load progress data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const avgCourseProgress = enrollments.length
    ? Math.round(
        enrollments.reduce((acc, e) => acc + Number(e.progressPercent || 0), 0) / enrollments.length,
      )
    : 0;
  const completedSessions = sessions.filter((s) => s.status === 'completed').length;
  const allObjectives = plans.flatMap((p) => p.objectives || []);
  const completedObjectives = allObjectives.filter((o: any) => o.status === 'completed' || o.progressPercent >= 100).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <TrendingUp className="h-5 w-5 text-[#ff006e]" /> My Academic Progress &amp; Reports
          </h1>
          <p className="text-xs text-slate-500">
            Live progress across your enrolled courses, personalized learning plans, and tutor progress reports.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#323f44] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Enrolled Courses</span>
          <div className="text-2xl font-black text-[#323f44] mt-1">{enrollments.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Avg. Course Progress</span>
          <div className="text-2xl font-black text-[#ff006e] mt-1">{avgCourseProgress}%</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Completed Sessions</span>
          <div className="text-2xl font-black text-[#323f44] mt-1">{completedSessions} / {sessions.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Learning Objectives</span>
          <div className="text-2xl font-black text-[#323f44] mt-1">{completedObjectives} / {allObjectives.length}</div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs font-semibold text-slate-500">
          Loading your progress overview...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Course Progress */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#323f44]">
              <BookOpenCheck className="h-4 w-4 text-[#ff006e]" /> Course Completion Progress
            </h2>
            {enrollments.length === 0 ? (
              <p className="text-xs text-slate-500">No enrolled courses yet.</p>
            ) : (
              <div className="space-y-4">
                {enrollments.map((e) => (
                  <div key={e.id} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#323f44]">{e.course?.name || 'Course'}</span>
                        <Badge variant={e.status === 'COMPLETED' ? 'success' : 'primary'}>{e.status}</Badge>
                      </div>
                      <span className="font-black text-[#323f44]">{e.progressPercent || 0}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#ff006e] transition-all"
                        style={{ width: `${Math.min(100, e.progressPercent || 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Learning Plans */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#323f44]">
              <Target className="h-4 w-4 text-[#ff006e]" /> Personalized Learning Plans ({plans.length})
            </h2>
            {plans.length === 0 ? (
              <p className="text-xs text-slate-500">
                No personalized learning plans have been assigned by your tutor yet.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {plans.map((p) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#ff006e]">{p.subject?.name || 'Subject'}</span>
                      <h3 className="text-sm font-bold text-[#323f44]">{p.title}</h3>
                      {(p.baselineLevel || p.targetLevel) && (
                        <p className="text-[11px] text-slate-500">
                          {p.baselineLevel || 'Start'} → {p.targetLevel || 'Target'}
                        </p>
                      )}
                    </div>
                    {(p.objectives || []).map((o: any) => (
                      <div key={o.id} className="space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className="text-[#323f44] inline-flex items-center gap-1">
                            {o.status === 'completed' && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                            {o.title}
                          </span>
                          <span>{o.progressPercent || 0}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white overflow-hidden">
                          <div className="h-full rounded-full bg-[#ff006e]" style={{ width: `${Math.min(100, o.progressPercent || 0)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tutor Progress Reports */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#323f44]">
              <FileBarChart2 className="h-4 w-4 text-[#ff006e]" /> Progress Reports ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-xs text-slate-500">
                No periodic progress reports have been published yet. Once your tutor generates a monthly or term report, it will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {reports.map((r) => {
                  const s = r.summaryData || {};
                  return (
                    <div key={r.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#323f44] capitalize">
                          {r.periodType || 'Periodic'} Report: {new Date(r.periodStart).toLocaleDateString()} – {new Date(r.periodEnd).toLocaleDateString()}
                        </span>
                        <Badge variant="success">Shared</Badge>
                      </div>
                      <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <CalendarCheck className="h-3.5 w-3.5 text-[#ff006e]" /> Sessions: {s.sessionsCompleted ?? 0}/{s.sessionsScheduled ?? 0}
                        </span>
                        <span>Tutoring Time: {s.totalTutoringMinutes ?? 0} min</span>
                        {s.averageAssessmentScore !== null && s.averageAssessmentScore !== undefined && (
                          <span>Avg. Assessment Score: {s.averageAssessmentScore}</span>
                        )}
                      </div>
                      {r.tutorNotes && (
                        <p className="text-xs text-[#323f44] bg-white border border-slate-200 rounded-lg px-3 py-2">
                          {r.tutorNotes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
