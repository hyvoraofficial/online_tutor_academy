'use client';

import * as React from 'react';
import { HeartHandshake } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminParentsPage() {
  const { showToast } = useToast();
  const [parents, setParents] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    scholarbApi.listParents()
      .then((d) => setParents(d || []))
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <HeartHandshake className="h-5 w-5 text-teal-600" /> Parents &amp; Guardians
        </h1>
        <p className="text-xs text-slate-500">Verified parent-student relationships supporting multi-child households (BR-02, BR-05, BR-14).</p>
      </div>
      <div className="sb-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Parent Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Timezone</th>
                <th className="px-4 py-3">Linked Children</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">Loading parents...</td></tr>
              ) : parents.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No parent profiles yet.</td></tr>
              ) : parents.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{p.fullName}</td>
                  <td className="px-4 py-3">{p.email}<div className="text-slate-500">{p.phone || '—'}</div></td>
                  <td className="px-4 py-3">{p.timezone}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(p.studentLinks || []).map((l: any) => (
                        <span key={l.id} className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-teal-800">
                          {l.student?.user?.firstName} {l.student?.user?.lastName} ({l.status})
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
