import { apiFetch, getApiErrorMessage } from '@/config/api.config';

async function parse<T>(res: Response, fallback: string): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(getApiErrorMessage(body, fallback));
  }
  return (body?.data !== undefined ? body.data : body) as T;
}

export const scholarbApi = {
  // Executive dashboard
  getExecutive: () => apiFetch('/analytics/executive').then((r) => parse<any>(r, 'Failed to load executive metrics.')),

  // CRM (BR-02, BR-16)
  getPipeline: () => apiFetch('/crm/pipeline').then((r) => parse<any>(r, 'Failed to load pipeline.')),
  listLeads: (params = '') => apiFetch(`/crm/leads${params}`).then((r) => parse<any>(r, 'Failed to load leads.')),
  createLead: (dto: any) => apiFetch('/crm/leads', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create lead.')),
  updateLead: (id: string, dto: any) => apiFetch(`/crm/leads/${id}`, { method: 'PATCH', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to update lead.')),
  submitPublicEnquiry: (dto: any) => apiFetch('/crm/public/enquiry', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to submit enquiry.')),
  listFollowUps: () => apiFetch('/crm/follow-ups').then((r) => parse<any[]>(r, 'Failed to load follow-ups.')),
  completeFollowUp: (id: string, outcome: string) => apiFetch(`/crm/follow-ups/${id}/complete`, { method: 'PATCH', body: JSON.stringify({ outcome }) }).then((r) => parse<any>(r, 'Failed to complete follow-up.')),

  // Admissions (BR-01)
  listAdmissions: () => apiFetch('/admissions').then((r) => parse<any[]>(r, 'Failed to load admissions.')),
  createAdmission: (dto: any) => apiFetch('/admissions', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create application.')),
  updateAdmissionStatus: (id: string, status: string, note?: string) => apiFetch(`/admissions/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, note }) }).then((r) => parse<any>(r, 'Failed to update status.')),
  convertAdmission: (id: string) => apiFetch(`/admissions/${id}/convert`, { method: 'POST' }).then((r) => parse<any>(r, 'Failed to convert admission.')),

  // Consultations & Demos (BR-03)
  listDemos: (tz = 'UTC') => apiFetch(`/demos?tz=${encodeURIComponent(tz)}`).then((r) => parse<any[]>(r, 'Failed to load demos.')),
  listConsultations: (tz = 'UTC') => apiFetch(`/demos/consultations?tz=${encodeURIComponent(tz)}`).then((r) => parse<any[]>(r, 'Failed to load consultations.')),
  getDemoAnalytics: () => apiFetch('/demos/analytics').then((r) => parse<any>(r, 'Failed to load demo analytics.')),
  createDemo: (dto: any) => apiFetch('/demos', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to book demo.')),
  submitPublicDemo: (dto: any) => apiFetch('/demos/public/request', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to request demo.')),
  updateDemoStatus: (id: string, status: string) => apiFetch(`/demos/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }).then((r) => parse<any>(r, 'Failed to update demo.')),
  convertDemoToAdmission: (id: string) => apiFetch(`/demos/${id}/convert-to-admission`, { method: 'POST' }).then((r) => parse<any>(r, 'Failed to convert demo.')),

  // Parents (BR-02, BR-05, BR-14)
  listParents: () => apiFetch('/parents').then((r) => parse<any[]>(r, 'Failed to load parents.')),
  getMyChildren: () => apiFetch('/parents/me/children').then((r) => parse<any>(r, 'Failed to load linked children.')),
  getChildDashboard: (studentId: string, tz = 'UTC') => apiFetch(`/parents/me/children/${studentId}/dashboard?tz=${encodeURIComponent(tz)}`).then((r) => parse<any>(r, 'Failed to load child dashboard.')),

  // Tutor Matching & Allocations (BR-04, BR-06)
  listAllocations: () => apiFetch('/tutor-allocations').then((r) => parse<any[]>(r, 'Failed to load tutor allocations.')),
  recommendTutors: (subjectId: string, extra = '') => apiFetch(`/tutor-allocations/recommendations?subjectId=${encodeURIComponent(subjectId)}${extra}`).then((r) => parse<any[]>(r, 'Failed to run tutor matching.')),
  assignTutor: (dto: any) => apiFetch('/tutor-allocations', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to assign tutor.')),
  verifyTutor: (teacherId: string, dto: any) => apiFetch(`/tutor-allocations/verify/${teacherId}`, { method: 'PATCH', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to update verification.')),
  getAvailability: (teacherId: string) => apiFetch(`/tutor-allocations/availability/${teacherId}`).then((r) => parse<any[]>(r, 'Failed to load availability.')),
  setAvailability: (teacherId: string, slots: any[]) => apiFetch(`/tutor-allocations/availability/${teacherId}`, { method: 'PUT', body: JSON.stringify({ slots }) }).then((r) => parse<any[]>(r, 'Failed to save availability.')),

  // Scheduling & Sessions (BR-07, BR-08)
  getCalendar: (tz = 'UTC') => apiFetch(`/sessions/calendar?tz=${encodeURIComponent(tz)}`).then((r) => parse<any[]>(r, 'Failed to load calendar.')),
  createSession: (dto: any) => apiFetch('/sessions', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to schedule session.')),
  createRecurring: (dto: any) => apiFetch('/sessions/recurring', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create recurring schedule.')),
  completeSession: (id: string, dto: any) => apiFetch(`/sessions/${id}/complete`, { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to complete session.')),
  listRescheduleRequests: () => apiFetch('/sessions/reschedule-requests').then((r) => parse<any[]>(r, 'Failed to load reschedule requests.')),
  reviewReschedule: (reqId: string, approve: boolean) => apiFetch(`/sessions/reschedule-requests/${reqId}/review`, { method: 'PATCH', body: JSON.stringify({ approve }) }).then((r) => parse<any>(r, 'Failed to review request.')),

  // Packages, Credits & Invoices (BR-09, BR-10)
  listPackages: () => apiFetch('/packages').then((r) => parse<any[]>(r, 'Failed to load packages.')),
  createPackage: (dto: any) => apiFetch('/packages', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create package.')),
  listStudentPackages: () => apiFetch('/packages/student-packages').then((r) => parse<any[]>(r, 'Failed to load student packages.')),
  enrollPackage: (dto: any) => apiFetch('/packages/enroll', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to enroll package.')),
  listInvoices: () => apiFetch('/packages/invoices').then((r) => parse<any>(r, 'Failed to load invoices.')),
  payInvoice: (id: string, dto: any) => apiFetch(`/packages/invoices/${id}/payments`, { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to record payment.')),
  requestRefund: (id: string, dto: any) => apiFetch(`/packages/invoices/${id}/refunds`, { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to request refund.')),
  getCreditLedger: (accountId: string) => apiFetch(`/packages/credit-accounts/${accountId}/ledger`).then((r) => parse<any>(r, 'Failed to load ledger.')),

  // Tutor Compensation & Payroll (BR-11)
  listRates: () => apiFetch('/compensation/rates').then((r) => parse<any[]>(r, 'Failed to load rates.')),
  createRate: (dto: any) => apiFetch('/compensation/rates', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create rate.')),
  listEarnings: () => apiFetch('/compensation/earnings').then((r) => parse<any>(r, 'Failed to load earnings.')),
  listPayroll: () => apiFetch('/compensation/payroll').then((r) => parse<any[]>(r, 'Failed to load payroll runs.')),
  draftPayroll: (dto: any) => apiFetch('/compensation/payroll/draft', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to draft payroll.')),
  advancePayroll: (id: string, dto: any) => apiFetch(`/compensation/payroll/${id}/status`, { method: 'PATCH', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to update payroll.')),

  // Learning Plans & Progress (BR-13)
  listLearningPlans: () => apiFetch('/progress/learning-plans').then((r) => parse<any[]>(r, 'Failed to load learning plans.')),
  createLearningPlan: (dto: any) => apiFetch('/progress/learning-plans', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create learning plan.')),
  listProgressReports: () => apiFetch('/progress/reports').then((r) => parse<any[]>(r, 'Failed to load progress reports.')),
  generateProgressReport: (studentId: string, dto: any) => apiFetch(`/progress/reports/${studentId}`, { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to generate report.')),

  // Communication (BR-14)
  listConversations: () => apiFetch('/communication/conversations').then((r) => parse<any[]>(r, 'Failed to load conversations.')),
  getMessages: (convId: string) => apiFetch(`/communication/conversations/${convId}/messages`).then((r) => parse<any[]>(r, 'Failed to load messages.')),
  sendMessage: (convId: string, body: string) => apiFetch(`/communication/conversations/${convId}/messages`, { method: 'POST', body: JSON.stringify({ body }) }).then((r) => parse<any>(r, 'Failed to send message.')),
  listCommLogs: () => apiFetch('/communication/logs').then((r) => parse<any[]>(r, 'Failed to load logs.')),

  // Customer Support (BR-16)
  listTickets: () => apiFetch('/support-tickets').then((r) => parse<any[]>(r, 'Failed to load tickets.')),
  createTicket: (dto: any) => apiFetch('/support-tickets', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create ticket.')),
  updateTicketStatus: (id: string, status: string) => apiFetch(`/support-tickets/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }).then((r) => parse<any>(r, 'Failed to update ticket.')),

  // Automation (BR-15)
  listAutomationRules: () => apiFetch('/automation/rules').then((r) => parse<any[]>(r, 'Failed to load automation rules.')),
  createAutomationRule: (dto: any) => apiFetch('/automation/rules', { method: 'POST', body: JSON.stringify(dto) }).then((r) => parse<any>(r, 'Failed to create rule.')),
  toggleAutomationRule: (id: string, isEnabled: boolean) => apiFetch(`/automation/rules/${id}/toggle`, { method: 'PATCH', body: JSON.stringify({ isEnabled }) }).then((r) => parse<any>(r, 'Failed to toggle rule.')),
  runAutomationRule: (id: string) => apiFetch(`/automation/rules/${id}/run`, { method: 'POST', body: JSON.stringify({}) }).then((r) => parse<any>(r, 'Failed to execute rule.')),
  listAutomationTasks: () => apiFetch('/automation/tasks').then((r) => parse<any[]>(r, 'Failed to load tasks.')),
  completeAutomationTask: (id: string) => apiFetch(`/automation/tasks/${id}/complete`, { method: 'PATCH' }).then((r) => parse<any>(r, 'Failed to complete task.')),
  listAutomationExecutions: () => apiFetch('/automation/executions').then((r) => parse<any[]>(r, 'Failed to load executions.')),

  // Integrations & Auth recovery
  listIntegrations: () => apiFetch('/integrations').then((r) => parse<any>(r, 'Failed to load integrations.')),
  forgotPassword: (email: string) => apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }).then((r) => parse<any>(r, 'Failed to request reset link.')),
  resetPassword: (token: string, newPassword: string) => apiFetch('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) }).then((r) => parse<any>(r, 'Failed to reset password.')),
};
