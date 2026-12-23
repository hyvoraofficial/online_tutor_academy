'use client';

import * as React from 'react';
import { BookOpenCheck, Users } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function TutorCoursesPage() {
  const { showToast } = useToast();
  const [enrollments, setEnrollments] = React.useState<any[]>([]);

  React.useEffect(() => {
    walletEcoApi.listInstructorEnrollments().then(setEnrollments).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
          <BookOpenCheck className="h-5 w-5 text-[#ff006e]" /> Skill Courses &amp; Enrolled Students
        </h1>
        <p className="text-xs text-slate-500">
          Students who purchase your assigned courses appear here automatically. Wallet and sponsor details remain strictly hidden.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
            <tr><th className="px-4 py-3">Course</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Progress</th><th className="px-4 py-3">Enrolled</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {enrollments.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-slate-400">No students enrolled in your assigned skill courses yet.</td></tr>
            ) : enrollments.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3 font-semibold text-[#323f44]">
                  {e.course?.name}
                  <div className="text-[10px] text-slate-400">{e.course?.category} · {e.course?.deliveryMode}</div>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#323f44]">
                    <Users className="h-3.5 w-3.5 text-[#ff006e]" />
                    {e.student?.user ? `${e.student.user.firstName} ${e.student.user.lastName}` : e.studentId}
                  </span>
                </td>
                <td className="px-4 py-3"><span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">{e.status}</span></td>
                <td className="px-4 py-3 font-bold text-[#323f44]">{e.progressPercent}%</td>
                <td className="px-4 py-3 text-[11px] text-slate-400">{new Date(e.enrolledAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
