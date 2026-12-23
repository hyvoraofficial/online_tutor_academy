'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Users,
  GraduationCap,
  Copy,
  Check,
  ArrowRight,
  LogIn,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { ScholarBLogo } from '@/components/shared/ScholarBLogo';

interface CredentialRow {
  username: string;
  password: string;
  email: string;
  name: string;
  role: string;
  note?: string;
}

const ADMIN_ACCOUNTS: CredentialRow[] = [
  {
    username: 'admin',
    password: 'admin',
    email: 'director@scholarb.example',
    name: 'Abhilash Panda',
    role: 'Director / Primary Admin',
    note: 'Full institutional access & maker-checker approvals',
  },
  {
    username: 'finance',
    password: 'finance',
    email: 'finance@scholarb.example',
    name: 'Raghav Menon',
    role: 'Finance Manager',
    note: 'Receipts, wallets, allocations, reconciliation & refunds',
  },
  {
    username: 'coordinator',
    password: 'coordinator',
    email: 'coordinator@scholarb.example',
    name: 'Priya Nair',
    role: 'Academic Coordinator',
    note: 'Admissions, courses, batches, scheduling & tutor allocation',
  },
];

const TUTOR_ACCOUNTS: CredentialRow[] = [
  {
    username: 'tutor',
    password: 'tutor',
    email: 'suresh.cnc@scholarb.example',
    name: 'Suresh Verma',
    role: 'Manufacturing & CNC',
    note: 'Primary tutor linked to Aarav (student) & CNC Live Lab',
  },
  {
    username: 'tutor2',
    password: 'tutor2',
    email: 'nisha.music@scholarb.example',
    name: 'Nisha Kulkarni',
    role: 'Music & Guitar',
  },
  {
    username: 'tutor3',
    password: 'tutor3',
    email: 'dev.cad@scholarb.example',
    name: 'Dev Sharma',
    role: 'CAD & 3D Printing',
  },
  {
    username: 'tutor4',
    password: 'tutor4',
    email: 'anita.tech@scholarb.example',
    name: 'Anita Desai',
    role: 'Programming & Robotics',
  },
];

const STUDENT_ACCOUNTS: CredentialRow[] = [
  {
    username: 'student',
    password: 'student',
    email: 'aarav@student.scholarb.example',
    name: 'Aarav Patel',
    role: 'Primary Demo Student',
    note: 'Enrolled courses, CNC live lab, ₹6,000 CNC-restricted wallet & certificate',
  },
  {
    username: 'student2',
    password: 'student2',
    email: 'ananya@student.scholarb.example',
    name: 'Ananya Iyer',
    role: 'Student',
  },
  {
    username: 'student3',
    password: 'student3',
    email: 'rohan@student.scholarb.example',
    name: 'Rohan Kapoor',
    role: 'Student',
  },
  {
    username: 'student4',
    password: 'student4',
    email: 'meera@student.scholarb.example',
    name: 'Meera Menon',
    role: 'Student',
  },
  {
    username: 'student5',
    password: 'student5',
    email: 'vihaan@student.scholarb.example',
    name: 'Vihaan Reddy',
    role: 'Student',
  },
  {
    username: 'student6',
    password: 'student6',
    email: 'diya@student.scholarb.example',
    name: 'Diya Joshi',
    role: 'Student',
  },
  {
    username: 'student7',
    password: 'student7',
    email: 'arjun@student.scholarb.example',
    name: 'Arjun Nair',
    role: 'Student',
  },
  {
    username: 'student8',
    password: 'student8',
    email: 'kavya@student.scholarb.example',
    name: 'Kavya Singh',
    role: 'Student',
  },
];

const LOGIN_STEPS = [
  {
    step: '01',
    title: 'Open the Login Portal',
    desc: 'Click any “Open Login Portal” button to navigate to /login.',
  },
  {
    step: '02',
    title: 'Choose the Matching Portal Tab',
    desc: 'Select Admin, Tutor, or Student before submitting. Role-based access strictly verifies the selected portal.',
  },
  {
    step: '03',
    title: 'Enter Username & Password',
    desc: 'Use the simplified username/password pairs below (full email login is also supported). Use the copy buttons for speed.',
  },
  {
    step: '04',
    title: 'Verify Portal Redirect & Data',
    desc: 'Confirm redirection to /admin, /tutor, or /student. Parent and Super Admin portals are retired and rejected (403).',
  },
];

const PORTAL_GUIDES = [
  {
    id: 'admin',
    title: 'Admin Portal',
    route: '/admin',
    badge: '3 Accounts',
    icon: ShieldCheck,
    summary:
      'Complete institutional management covering business operations, academics, sponsorship, wallet ledger, commerce, hiring, and internal permissions.',
    features: [
      'Executive Dashboard with live PostgreSQL metrics (students, tutors, courses, wallets, verified funds, ledger status)',
      'Courses (card grid with INR pricing, category, delivery mode, duration, skill tags & auto-sync to Student Marketplace)',
      'Batches (6 active cohorts linked across all 6 courses) & 6-step New Admission Registration',
      'Sponsors & Grants (maker-checker fund receipt verification, spending restrictions, individual & bulk allocations)',
      'Wallet & Double-Entry Ledger (integer paise precision, immutable journals, freeze/unfreeze, CSV statements, reconciliation)',
      'Marketplace & Orders (inventory, fulfillment, refunds & “Verify Payment & Enroll” for student self-pay orders)',
      'Announcements (targeted to Students, Tutors, All Staff, specific courses or sponsored groups)',
      'CRM & Enquiries, Demos, Students, Guardians & Contacts, Tutors & Allocation, Scheduling & Calendar',
      'Live/Recorded Classes, CBT Assessments, Progress, Packages, Finance & Invoices, Tutor Compensation',
      'Certifications, Hiring & Placements, Messages & Inbox, Support Tickets, Automation, Reports, Settings & Integrations',
    ],
  },
  {
    id: 'tutor',
    title: 'Tutor / Instructor Portal',
    route: '/tutor',
    badge: '4 Accounts',
    icon: Users,
    summary:
      'Teaching and skill-training workspace strictly scoped to each instructor’s assigned courses, cohorts, and students. Wallet and sponsor details stay hidden.',
    features: [
      'Dashboard with assigned schedule, students, live announcement banner, and teaching overview',
      'Announcements (publish notices directly to assigned/all students — blocked from staff broadcasts)',
      'Skill Courses & Enrolled Students (automatically populated when students purchase courses)',
      'My Calendar (time-zone-aware sessions), Demo Classes & Availability management',
      'Live Classes & Recorded Classes management for theory and practical labs',
      'My Students, Assignments & Grading, Study Materials & File Uploads',
      'CBT Assessments, Student Progress Tracking & Course Completion Recommendations',
      'Messages & Inbox (internal communication with assigned students and staff)',
      'My Earnings & Compensation History plus Instructor Profile',
    ],
  },
  {
    id: 'student',
    title: 'Student Portal',
    route: '/student',
    badge: '8 Accounts',
    icon: GraduationCap,
    summary:
      'Unified learner experience combining academic classes, enrolled skill labs, closed-loop sponsored wallet, self-pay marketplace, certificates, and career centre.',
    features: [
      'Dashboard (KPI overview, Course Subjects, My Enrolled Courses & Skill Labs, plus Explore Available Courses with ₹ pricing)',
      'My Learning (clean focused view showing only enrolled courses & skill labs with progress bars)',
      'Announcements (top nav button with unread count, live banner below navbar & acknowledgment)',
      'My Wallet (available/reserved credits, sponsor sources, category restrictions, transaction history & CSV statements)',
      'Marketplace (buy with ScholarB Wallet OR “Pay with Own Money / Self-Pay” via UPI/Bank Transfer/Cash; Razorpay marked config-required)',
      'My Orders (order history, self-pay verification status, sponsor funding breakdown & refund requests)',
      'My Calendar (time-zone switcher, upcoming live sessions, join link & reschedule request modal)',
      'My Progress (enrolled course %, session completion, personalized learning plans & tutor progress reports)',
      'Support (create help tickets, track open/resolved status & reply on ticket threads)',
      'Live/Recorded Classes, CBT Assessments, Assignments, Study Materials, Results, Fees & Packages, Skills & Certs, Career Centre, Messages & Guardian Info',
    ],
  },
];

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white hover:border-[#ff006e] hover:text-[#ff006e] px-2.5 py-1 text-[11px] font-mono font-bold text-[#323f44] transition-colors cursor-pointer"
      title={`Copy ${label || value}`}
    >
      <span>{value}</span>
      {copied ? (
        <Check className="h-3 w-3 text-emerald-600 shrink-0" />
      ) : (
        <Copy className="h-3 w-3 text-slate-400 shrink-0" />
      )}
    </button>
  );
}

function CredentialsTable({
  title,
  portalTab,
  accent,
  rows,
}: {
  title: string;
  portalTab: string;
  accent: string;
  rows: CredentialRow[];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#f7f7f7] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 items-center rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-3 text-[10px] font-bold uppercase tracking-wider text-[#ff006e]">
            {portalTab}
          </span>
          <h3 className="text-base font-bold text-[#323f44]">{title}</h3>
        </div>
        <span className="text-xs font-semibold text-slate-500">{accent}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-white border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">User / Name</th>
              <th className="px-5 py-3">Role / Track</th>
              <th className="px-5 py-3">Username</th>
              <th className="px-5 py-3">Password</th>
              <th className="px-5 py-3">Email (Alternate Login)</th>
              <th className="px-5 py-3">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.username} className="hover:bg-[#fff8fb] transition-colors">
                <td className="px-5 py-3 font-bold text-[#323f44] whitespace-nowrap">{r.name}</td>
                <td className="px-5 py-3 text-slate-600 font-medium whitespace-nowrap">{r.role}</td>
                <td className="px-5 py-3">
                  <CopyButton value={r.username} label="username" />
                </td>
                <td className="px-5 py-3">
                  <CopyButton value={r.password} label="password" />
                </td>
                <td className="px-5 py-3">
                  <CopyButton value={r.email} label="email" />
                </td>
                <td className="px-5 py-3 text-[11px] text-slate-500 min-w-[200px]">
                  {r.note || 'Standard account'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function QaTestingHub() {
  return (
    <div className="min-h-screen bg-[#f7f7f7] text-[#323f44]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <ScholarBLogo />
            <span className="hidden sm:inline-flex items-center rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#ff006e]">
              Portal Access Hub
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-[#323f44]">
            <a href="#how-to-login" className="hover:text-[#ff006e] transition-colors">
              How to Login
            </a>
            <a href="#credentials" className="hover:text-[#ff006e] transition-colors">
              Credentials (15)
            </a>
            <a href="#portal-features" className="hover:text-[#ff006e] transition-colors">
              Portal Features
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-5 text-xs font-bold text-white shadow-sm transition-colors shrink-0"
          >
            <LogIn className="h-4 w-4" />
            <span>Open Login Portal</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {/* Hero / Environment Overview */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> 3-Portal Architecture: Admin · Tutor · Student
            </span>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-8 space-y-4">
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#323f44] leading-tight">
                ScholarB Academy — Portal Access, Credentials &amp; Guide
              </h1>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-6 text-sm font-bold text-white shadow-sm transition-colors"
                >
                  Sign In to Any Portal <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#credentials"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white hover:border-[#ff006e] hover:text-[#ff006e] px-6 text-sm font-bold text-[#323f44] transition-colors"
                >
                  View All 15 Accounts
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              {[
                { label: 'Admin Accounts', value: '3' },
                { label: 'Tutor Accounts', value: '4' },
                { label: 'Student Accounts', value: '8' },
                { label: 'Active Courses', value: '6' },
                { label: 'Active Batches', value: '6' },
                { label: 'Marketplace Items', value: '10' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-slate-200 bg-[#f7f7f7] p-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {stat.label}
                  </div>
                  <div className="text-2xl font-black text-[#323f44] mt-1">{stat.value}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              <strong>Environment Notice:</strong> Simplified credentials below are strictly for isolated local
              verification and demos (<code className="font-mono">APP_MODE=demo</code>). Restore strong unique passwords
              and remove these credentials from the homepage before public or production deployment.
            </span>
          </div>
        </section>

        {/* How to Login */}
        <section id="how-to-login" className="space-y-5 scroll-mt-24">
          <div>
            <h2 className="text-2xl font-black text-[#323f44]">How to Login</h2>
            <p className="text-sm text-slate-600 mt-1">
              Every account authenticates through <code className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-xs font-mono">/login</code> with JWT session cookies and strict role-based access control.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LOGIN_STEPS.map((item) => (
              <div key={item.step} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#fff0f6] border border-[#ffc2dc] text-xs font-black text-[#ff006e]">
                  {item.step}
                </span>
                <h3 className="text-sm font-bold text-[#323f44]">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* All 15 Credentials */}
        <section id="credentials" className="space-y-6 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black text-[#323f44]">All Login Credentials (15 Accounts)</h2>
              <p className="text-sm text-slate-600 mt-1">
                Click any username, password, or email pill to copy it to your clipboard.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-bold text-white transition-colors"
            >
              Go to /login <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <CredentialsTable
            title="Admin Portal Accounts"
            portalTab="Admin Tab"
            accent="Redirects to /admin"
            rows={ADMIN_ACCOUNTS}
          />

          <CredentialsTable
            title="Tutor / Instructor Portal Accounts"
            portalTab="Tutor Tab"
            accent="Redirects to /tutor"
            rows={TUTOR_ACCOUNTS}
          />

          <CredentialsTable
            title="Student Portal Accounts"
            portalTab="Student Tab"
            accent="Redirects to /student"
            rows={STUDENT_ACCOUNTS}
          />
        </section>

        {/* Portal Features Guide */}
        <section id="portal-features" className="space-y-6 scroll-mt-24">
          <div>
            <h2 className="text-2xl font-black text-[#323f44]">Main Features by Portal</h2>
            <p className="text-sm text-slate-600 mt-1">
              Overview of every core module available for verification inside ScholarB’s three authorized portals.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {PORTAL_GUIDES.map((guide) => {
              const Icon = guide.icon;
              return (
                <div
                  key={guide.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff0f6] border border-[#ffc2dc] text-[#ff006e]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#323f44]">
                        {guide.badge} · {guide.route}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-black text-[#323f44]">{guide.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed mt-1">{guide.summary}</p>
                    </div>

                    <ul className="space-y-2 border-t border-slate-100 pt-4">
                      {guide.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-xs text-slate-700 leading-snug">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#ff006e] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/login"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#ffc2dc] bg-[#fff0f6] hover:bg-[#ff006e] hover:text-white px-4 py-2.5 text-xs font-bold text-[#ff006e] transition-colors"
                  >
                    Sign In to {guide.title} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 mt-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span className="font-semibold text-[#323f44]">© 2026 ScholarB Academy — Independent White-Label Platform</span>
          <span>Portal Access Home Page · Do not publish simplified credentials to production.</span>
        </div>
      </footer>
    </div>
  );
}
