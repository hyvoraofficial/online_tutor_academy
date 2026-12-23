'use client';

import * as React from 'react';
import { UserSearch, Plus, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { useToast } from '@/providers/ToastProvider';

const STATUS_BADGE: Record<string, string> = {
  new_enquiry: 'bg-sky-50 text-sky-700 border-sky-200',
  contacted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  qualified: 'bg-teal-50 text-teal-700 border-teal-200',
  consultation_scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  demo_scheduled: 'bg-purple-50 text-purple-700 border-purple-200',
  demo_completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  enrolled: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  lost: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AdminCrmPage() {
  const { showToast } = useToast();
  const [pipeline, setPipeline] = React.useState<any>(null);
  const [leads, setLeads] = React.useState<any[]>([]);
  const [followUps, setFollowUps] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showCreate, setShowCreate] = React.useState(false);
  const [form, setForm] = React.useState({ parentName: '', email: '', phone: '', studentName: '', studentGrade: 'Grade 9', enquiryType: 'parent_admission' });

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [p, l, f] = await Promise.all([
        scholarbApi.getPipeline(),
        scholarbApi.listLeads(),
        scholarbApi.listFollowUps(),
      ]);
      setPipeline(p);
      setLeads(l?.items || []);
      setFollowUps(f || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await scholarbApi.createLead({ ...form, contactName: form.parentName });
      showToast(res.duplicateDetected ? 'Lead created (flagged possible duplicate)' : 'Lead created successfully', 'success');
      setShowCreate(false);
      setForm({ parentName: '', email: '', phone: '', studentName: '', studentGrade: 'Grade 9', enquiryType: 'parent_admission' });
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleStatus = async (id: string, status: string) => {
    try {
      await scholarbApi.updateLead(id, { status });
      showToast('Lead status updated', 'success');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <UserSearch className="h-5 w-5 text-teal-600" /> CRM, Parent &amp; Customer Enquiries
          </h1>
          <p className="text-xs text-slate-500">Unified lead pipeline, duplicate detection, and follow-up tracking (BR-02, BR-16).</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button onClick={() => setShowCreate((v) => !v)} className="sb-gradient-cta inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
            <Plus className="h-3.5 w-3.5" /> New Enquiry
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: 'Total Leads', value: pipeline?.totalLeads ?? '—' },
          { label: 'Enrolled', value: pipeline?.enrolledCount ?? '—' },
          { label: 'Conversion Rate', value: pipeline ? `${pipeline.conversionRatePct}%` : '—' },
          { label: 'Overdue Follow-Ups', value: pipeline?.overdueFollowUps ?? '—' },
        ].map((k) => (
          <div key={k.label} className="sb-card p-4">
            <div className="text-xs font-medium text-slate-500">{k.label}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{k.value}</div>
          </div>
        ))}
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="sb-card grid gap-3 p-5 sm:grid-cols-3">
          <input required placeholder="Parent / Contact Name" value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <input placeholder="Student Name" value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <select value={form.enquiryType} onChange={(e) => setForm({ ...form, enquiryType: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
            <option value="parent_admission">Parent Admission Enquiry</option>
            <option value="customer_general">General Customer Enquiry</option>
            <option value="existing_parent">Existing Parent Request</option>
            <option value="billing_enquiry">Billing Enquiry</option>
          </select>
          <button type="submit" className="sb-gradient-cta rounded-lg px-4 py-2 text-sm font-semibold text-white cursor-pointer">Save Lead</button>
        </form>
      )}

      {/* Leads table */}
      <div className="sb-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">Active Leads Pipeline</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Lead #</th>
                <th className="px-4 py-3">Contact / Parent</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading leads...</td></tr>
              ) : leads.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No leads yet. Create one or receive enquiries from /register.</td></tr>
              ) : leads.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-700">{l.leadNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{l.contactName}</div>
                    <div className="text-slate-500">{l.email}</div>
                  </td>
                  <td className="px-4 py-3">{l.studentName || '—'} {l.studentGrade ? `(${l.studentGrade})` : ''}</td>
                  <td className="px-4 py-3 capitalize">{String(l.enquiryType).replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 font-medium capitalize ${STATUS_BADGE[l.status] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                      {String(l.status).replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <select value={l.status} onChange={(e) => handleStatus(l.id, e.target.value)} className="rounded border border-slate-200 bg-white px-2 py-1 text-xs">
                      {['new_enquiry', 'contacted', 'qualified', 'consultation_scheduled', 'demo_scheduled', 'demo_completed', 'enrolled', 'lost'].map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Follow-ups */}
      <div className="sb-card p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Clock className="h-4 w-4 text-teal-600" /> Scheduled Follow-Ups ({followUps.length})
        </div>
        {followUps.length === 0 ? (
          <p className="text-xs text-slate-400">No pending follow-ups.</p>
        ) : (
          <div className="space-y-2">
            {followUps.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-800">{f.lead?.contactName}</span>
                  <span className="mx-1.5 text-slate-400">&bull;</span>
                  <span className="text-slate-600">{f.note}</span>
                </div>
                {f.status === 'pending' ? (
                  <button
                    onClick={async () => { await scholarbApi.completeFollowUp(f.id, 'Completed by coordinator'); load(); }}
                    className="inline-flex items-center gap-1 rounded bg-teal-50 px-2.5 py-1 font-medium text-teal-700 hover:bg-teal-100 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Done
                  </button>
                ) : (
                  <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">Completed</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
