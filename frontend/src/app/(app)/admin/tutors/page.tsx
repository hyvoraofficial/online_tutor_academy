'use client';

import * as React from 'react';
import { Users, ShieldCheck, ShieldAlert } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminTutorsAllocationPage() {
  const { showToast } = useToast();
  const [allocations, setAllocations] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    scholarbApi.listAllocations()
      .then((d) => setAllocations(d || []))
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Users className="h-5 w-5 text-teal-600" /> Tutors &amp; Intelligent Allocation
        </h1>
        <p className="text-xs text-slate-500">Rule-based tutor matching, active allocations, workload, and verified vetting history (BR-04, BR-06).</p>
      </div>

      <div className="sb-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">
          Active Tutor Allocations ({allocations.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Assigned Tutor</th>
                <th className="px-4 py-3">Match Score</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading allocations...</td></tr>
              ) : allocations.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No tutor allocations found.</td></tr>
              ) : allocations.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{a.student?.user?.firstName} {a.student?.user?.lastName}</td>
                  <td className="px-4 py-3">{a.subject?.name}</td>
                  <td className="px-4 py-3">{a.teacher?.user?.firstName} {a.teacher?.user?.lastName}</td>
                  <td className="px-4 py-3">
                    {a.matchScore !== null && a.matchScore !== undefined ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-700">
                        <ShieldCheck className="h-3 w-3" /> {a.matchScore}/100
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400"><ShieldAlert className="h-3 w-3" /> Manual</span>
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize">{a.allocationType}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 capitalize">{a.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
