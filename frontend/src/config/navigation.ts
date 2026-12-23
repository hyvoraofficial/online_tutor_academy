import { UserRole } from './roles';

export interface NavigationItem {
  title: string;
  href: string;
  icon: string;
  badge?: string;
}

export function isFinanceAccount(email?: string | null): boolean {
  const normalized = (email || '').trim().toLowerCase();
  return (
    normalized === 'finance@scholarb.example' ||
    normalized.startsWith('finance@') ||
    normalized.startsWith('finance.')
  );
}

export const FINANCE_NAVIGATION_ITEMS: NavigationItem[] = [
  { title: 'Wallet & Ledger', href: '/admin/wallets', icon: 'Wallet', badge: 'INR' },
  { title: 'Sponsors & Grants', href: '/admin/sponsors', icon: 'HandCoins' },
  { title: 'Marketplace & Orders', href: '/admin/marketplace', icon: 'ShoppingBag' },
  { title: 'Finance & Invoices', href: '/admin/finance', icon: 'Receipt' },
  { title: 'Fee Structure', href: '/admin/fee-structure', icon: 'FileSpreadsheet' },
  { title: 'Fee Collection', href: '/admin/fees', icon: 'CreditCard' },
  { title: 'Payments', href: '/admin/payments', icon: 'Landmark' },
  { title: 'Packages & Credits', href: '/admin/packages', icon: 'Package' },
  { title: 'Tutor Compensation', href: '/admin/compensation', icon: 'Banknote' },
  { title: 'Reports & Export', href: '/admin/reports', icon: 'BarChart3' },
  { title: 'Announcements', href: '/admin/announcements', icon: 'Megaphone' },
];

export const FINANCE_ALLOWED_ROUTES = FINANCE_NAVIGATION_ITEMS.map((i) => i.href);

export const NAVIGATION_ITEMS: Record<UserRole, NavigationItem[]> = {
  ACADEMY_ADMIN: [
    { title: 'Executive Dashboard', href: '/admin', icon: 'LayoutDashboard' },
    { title: 'Courses', href: '/admin/courses', icon: 'BookOpen' },
    { title: 'Batches', href: '/admin/batches', icon: 'Layers' },
    { title: 'Announcements', href: '/admin/announcements', icon: 'Megaphone' },
    { title: 'Wallet & Ledger', href: '/admin/wallets', icon: 'Wallet', badge: 'INR' },
    { title: 'Sponsors & Grants', href: '/admin/sponsors', icon: 'HandCoins' },
    { title: 'Marketplace & Orders', href: '/admin/marketplace', icon: 'ShoppingBag' },
    { title: 'Certifications', href: '/admin/certifications', icon: 'BadgeCheck' },
    { title: 'Hiring & Placements', href: '/admin/career', icon: 'Briefcase' },
    { title: 'Messages & Inbox', href: '/admin/communication-hub', icon: 'Mail' },
    { title: 'CRM & Enquiries', href: '/admin/crm', icon: 'UserSearch' },
    { title: 'Admissions', href: '/admin/admissions', icon: 'UserPlus' },
    { title: 'Consultations & Demos', href: '/admin/demos', icon: 'CalendarCheck' },
    { title: 'Students', href: '/admin/students', icon: 'GraduationCap' },
    { title: 'Guardians & Contacts', href: '/admin/parents', icon: 'HeartHandshake' },
    { title: 'Tutors & Allocation', href: '/admin/tutors', icon: 'Users' },
    { title: 'Scheduling & Calendar', href: '/admin/scheduling', icon: 'CalendarDays' },
    { title: 'Live Classes', href: '/admin/live-classes', icon: 'Video' },
    { title: 'Recorded Classes', href: '/admin/recorded-classes', icon: 'Film' },
    { title: 'Assessments (CBT)', href: '/admin/live-exams', icon: 'HelpCircle' },
    { title: 'Learning & Progress', href: '/admin/progress', icon: 'TrendingUp' },
    { title: 'Packages & Credits', href: '/admin/packages', icon: 'Package' },
    { title: 'Finance & Invoices', href: '/admin/finance', icon: 'Receipt' },
    { title: 'Tutor Compensation', href: '/admin/compensation', icon: 'Banknote' },
    { title: 'Customer Support', href: '/admin/support', icon: 'LifeBuoy' },
    { title: 'Automation', href: '/admin/automation', icon: 'Workflow' },
    { title: 'Reports & Export', href: '/admin/reports', icon: 'FileSpreadsheet' },
    { title: 'Settings & Roles', href: '/admin/settings', icon: 'Settings' },
    { title: 'Integrations', href: '/admin/integrations', icon: 'Plug' },
  ],
  TEACHER: [
    { title: 'Dashboard', href: '/tutor', icon: 'LayoutDashboard' },
    { title: 'Announcements', href: '/tutor/announcements', icon: 'Megaphone' },
    { title: 'Skill Courses & Enrolled', href: '/tutor/courses', icon: 'BookOpenCheck' },
    { title: 'Messages & Inbox', href: '/tutor/messages', icon: 'Mail' },
    { title: 'My Calendar', href: '/tutor/calendar', icon: 'CalendarDays' },
    { title: 'Live Classes', href: '/teacher/live-classes', icon: 'Video', badge: 'Live' },
    { title: 'Demo Classes', href: '/tutor/demos', icon: 'CalendarCheck' },
    { title: 'Availability', href: '/tutor/availability', icon: 'Clock' },
    { title: 'My Students', href: '/teacher/students', icon: 'GraduationCap' },
    { title: 'Recorded Classes', href: '/teacher/recorded-classes', icon: 'Film' },
    { title: 'Assessments (CBT)', href: '/teacher/live-exams', icon: 'HelpCircle' },
    { title: 'Assignments', href: '/teacher/assignments', icon: 'ClipboardList' },
    { title: 'Study Materials', href: '/teacher/materials', icon: 'FileUp' },
    { title: 'Student Progress', href: '/tutor/progress', icon: 'TrendingUp' },
    { title: 'My Earnings', href: '/tutor/earnings', icon: 'Wallet' },
    { title: 'Profile', href: '/teacher/profile', icon: 'User' },
  ],
  STUDENT: [
    { title: 'Dashboard', href: '/student', icon: 'LayoutDashboard' },
    { title: 'My Learning', href: '/student/learning', icon: 'BookOpenCheck' },
    { title: 'Announcements', href: '/student/announcements', icon: 'Megaphone' },
    { title: 'My Wallet', href: '/student/wallet', icon: 'Wallet', badge: 'INR' },
    { title: 'Marketplace', href: '/student/marketplace', icon: 'ShoppingBag' },
    { title: 'My Orders', href: '/student/orders', icon: 'PackageCheck' },
    { title: 'Fees & Packages', href: '/student/fees', icon: 'Receipt' },
    { title: 'My Skills & Certs', href: '/student/skills', icon: 'BadgeCheck' },
    { title: 'Career Centre', href: '/student/career', icon: 'Briefcase' },
    { title: 'Messages & Inbox', href: '/student/messages', icon: 'Mail' },
    { title: 'My Calendar', href: '/student/calendar', icon: 'CalendarDays' },
    { title: 'Live Classes', href: '/student/live-classes', icon: 'Video', badge: 'Live' },
    { title: 'Recorded Classes', href: '/student/recorded-classes', icon: 'Film' },
    { title: 'Assessments (CBT)', href: '/student/live-exams', icon: 'HelpCircle' },
    { title: 'My Progress', href: '/student/progress', icon: 'TrendingUp' },
    { title: 'Assignments', href: '/student/assignments', icon: 'ClipboardCheck' },
    { title: 'Study Materials', href: '/student/materials', icon: 'FileText' },
    { title: 'Results', href: '/student/results', icon: 'Award' },
    { title: 'Guardian Info', href: '/student/guardians', icon: 'HeartHandshake' },
    { title: 'Support', href: '/student/support', icon: 'LifeBuoy' },
    { title: 'Profile', href: '/student/profile', icon: 'User' },
  ],
};
