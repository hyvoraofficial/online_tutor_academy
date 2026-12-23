import { apiFetch, getApiErrorMessage } from '@/config/api.config';

async function parse<T>(res: Response, fallback: string): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(getApiErrorMessage(body, fallback));
  }
  return (body?.data !== undefined ? body.data : body) as T;
}

/**
 * Format integer minor units (e.g. INR paise as string or bigint or number)
 * without floating-point precision loss for display.
 */
export function formatInrMinor(minor: string | number | bigint | null | undefined, currency = 'INR'): string {
  if (minor === null || minor === undefined || minor === '') return currency === 'INR' ? '₹0.00' : `${currency} 0.00`;
  let val = BigInt(0);
  try {
    val = typeof minor === 'bigint' ? minor : BigInt(String(minor).split('.')[0]);
  } catch {
    return currency === 'INR' ? '₹0.00' : `${currency} 0.00`;
  }
  const neg = val < BigInt(0);
  const abs = neg ? -val : val;
  const whole = abs / BigInt(100);
  const frac = abs % BigInt(100);
  const formattedWhole = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const symbol = currency === 'INR' ? '₹' : `${currency} `;
  return `${neg ? '-' : ''}${symbol}${formattedWhole}.${frac.toString().padStart(2, '0')}`;
}

export function formatInrShort(minor: string | number | bigint | null | undefined): string {
  const full = formatInrMinor(minor, 'INR');
  return full.endsWith('.00') ? full.slice(0, -3) : full;
}

export function rupeesToPaise(rupeesInput: string | number): number {
  const clean = String(rupeesInput).replace(/[,₹\s]/g, '').trim();
  if (!clean) return 0;
  const num = Number(clean);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function newIdempotencyKey(prefix = 'sb'): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export const walletEcoApi = {
  // --- Wallets ---
  getMyWallet: () => apiFetch('/wallets/me').then((r) => parse<any>(r, 'Failed to load wallet.')),
  getMyWalletTransactions: (limit = 100) =>
    apiFetch(`/wallets/me/transactions?limit=${limit}`).then((r) => parse<any[]>(r, 'Failed to load transactions.')),
  getEligibleBalance: (productId: string) =>
    apiFetch(`/wallets/me/eligible-balance?productId=${encodeURIComponent(productId)}`).then((r) =>
      parse<any>(r, 'Failed to check eligible balance.'),
    ),
  getMyGuardians: () =>
    apiFetch('/parents/student/me').then((r) => parse<any>(r, 'Failed to load guardian records.')),
  getIntegrationsStatus: () =>
    apiFetch('/integrations/status').then((r) => parse<any[]>(r, 'Failed to load integration status.')),
  getWalletDashboard: () =>
    apiFetch('/wallets/admin/dashboard').then((r) => parse<any>(r, 'Failed to load wallet dashboard.')),
  listWallets: (search = '', status = '') => {
    const q = new URLSearchParams();
    if (search) q.set('search', search);
    if (status) q.set('status', status);
    return apiFetch(`/wallets${q.toString() ? `?${q.toString()}` : ''}`).then((r) =>
      parse<any[]>(r, 'Failed to load wallets.'),
    );
  },
  getWalletDetail: (id: string) =>
    apiFetch(`/wallets/${id}`).then((r) => parse<any>(r, 'Failed to load wallet details.')),
  getWalletTransactions: (id: string) =>
    apiFetch(`/wallets/${id}/transactions`).then((r) => parse<any[]>(r, 'Failed to load wallet ledger.')),
  freezeWallet: (id: string, reason: string) =>
    apiFetch(`/wallets/${id}/freeze`, { method: 'POST', body: JSON.stringify({ reason }) }).then((r) =>
      parse<any>(r, 'Failed to freeze wallet.'),
    ),
  unfreezeWallet: (id: string) =>
    apiFetch(`/wallets/${id}/unfreeze`, { method: 'POST' }).then((r) => parse<any>(r, 'Failed to unfreeze wallet.')),
  backfillWallets: () =>
    apiFetch('/wallets/admin/backfill', { method: 'POST' }).then((r) => parse<any>(r, 'Failed to backfill wallets.')),
  expireDueLots: () =>
    apiFetch('/wallets/admin/expire-due', { method: 'POST' }).then((r) => parse<any>(r, 'Failed to process expiry.')),
  requestWalletAdjustment: (walletId: string, dto: { amountMinor: number; notes: string }) =>
    apiFetch(`/wallets/${walletId}/adjustment-requests`, { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to request adjustment.'),
    ),
  listApprovals: () =>
    apiFetch('/wallets/admin/approvals').then((r) => parse<any[]>(r, 'Failed to load financial approvals.')),
  rejectApproval: (id: string, notes: string) =>
    apiFetch(`/wallets/admin/approvals/${id}/reject`, { method: 'POST', body: JSON.stringify({ notes }) }).then((r) =>
      parse<any>(r, 'Failed to reject approval.'),
    ),
  downloadStatementCsv: (walletId: string) => apiFetch(`/wallets/${walletId}/statement.csv`),

  // --- Ledger & Reconciliation ---
  listLedgerAccounts: () =>
    apiFetch('/finance/ledger/accounts').then((r) => parse<any[]>(r, 'Failed to load ledger accounts.')),
  listLedgerTransactions: (limit = 100) =>
    apiFetch(`/finance/ledger?limit=${limit}`).then((r) => parse<any[]>(r, 'Failed to load ledger journals.')),
  runReconciliation: () =>
    apiFetch('/finance/reconciliation/run', { method: 'POST' }).then((r) => parse<any>(r, 'Failed to run reconciliation.')),
  listReconciliations: () =>
    apiFetch('/finance/reconciliation').then((r) => parse<any[]>(r, 'Failed to load reconciliations.')),

  // --- Sponsors, Programs, Receipts, Allocations ---
  listSponsors: () => apiFetch('/sponsors').then((r) => parse<any[]>(r, 'Failed to load sponsors.')),
  createSponsor: (dto: any) =>
    apiFetch('/sponsors', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create sponsor.'),
    ),
  listPrograms: () => apiFetch('/sponsorships').then((r) => parse<any[]>(r, 'Failed to load programs.')),
  createProgram: (dto: any) =>
    apiFetch('/sponsorships', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create program.'),
    ),
  getProgramUtilization: (id: string) =>
    apiFetch(`/sponsorships/${id}/utilization`).then((r) => parse<any>(r, 'Failed to load utilization report.')),
  listReceipts: () => apiFetch('/fund-receipts').then((r) => parse<any[]>(r, 'Failed to load receipts.')),
  recordReceipt: (programId: string, dto: any) =>
    apiFetch(`/sponsorships/${programId}/receipts`, { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to record receipt.'),
    ),
  verifyReceipt: (id: string) =>
    apiFetch(`/fund-receipts/${id}/verify`, { method: 'POST' }).then((r) =>
      parse<any>(r, 'Failed to verify receipt.'),
    ),
  rejectReceipt: (id: string, reason: string) =>
    apiFetch(`/fund-receipts/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }).then((r) =>
      parse<any>(r, 'Failed to reject receipt.'),
    ),
  listAllocations: (programId?: string) =>
    apiFetch(`/allocations${programId ? `?programId=${encodeURIComponent(programId)}` : ''}`).then((r) =>
      parse<any[]>(r, 'Failed to load allocations.'),
    ),
  allocateToStudent: (programId: string, dto: any) =>
    apiFetch(`/sponsorships/${programId}/allocations`, { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to allocate funds.'),
    ),
  bulkAllocate: (programId: string, dto: any) =>
    apiFetch(`/sponsorships/${programId}/bulk-allocations`, { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to run bulk allocation.'),
    ),

  // --- Marketplace, Inventory, Orders, Refunds, Enrollments ---
  listCategories: () => apiFetch('/marketplace/categories').then((r) => parse<any[]>(r, 'Failed to load categories.')),
  createCategory: (dto: any) =>
    apiFetch('/marketplace/categories', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create category.'),
    ),
  listProducts: (params?: { category?: string; type?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.category) q.set('category', params.category);
    if (params?.type) q.set('type', params.type);
    if (params?.search) q.set('search', params.search);
    return apiFetch(`/marketplace/products${q.toString() ? `?${q.toString()}` : ''}`).then((r) =>
      parse<any[]>(r, 'Failed to load products.'),
    );
  },
  createProduct: (dto: any) =>
    apiFetch('/marketplace/products', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create product.'),
    ),
  adjustStock: (productId: string, quantityDelta: number, notes: string) =>
    apiFetch(`/marketplace/products/${productId}/stock`, {
      method: 'POST',
      body: JSON.stringify({ quantityDelta, notes }),
    }).then((r) => parse<any>(r, 'Failed to adjust stock.')),
  checkout: (
    items: Array<{ productId: string; quantity: number }>,
    idempotencyKey: string,
    opts?: { paymentMethod?: 'WALLET' | 'DIRECT_PAYMENT' | 'ONLINE'; paymentChannel?: string; paymentReference?: string; notes?: string },
  ) =>
    apiFetch('/marketplace/checkout', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({
        items,
        paymentMethod: opts?.paymentMethod || 'WALLET',
        paymentChannel: opts?.paymentChannel,
        paymentReference: opts?.paymentReference,
        notes: opts?.notes,
      }),
    }).then((r) => parse<any>(r, 'Checkout failed.')),
  verifyDirectPayment: (orderId: string, notes?: string) =>
    apiFetch(`/orders/${orderId}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    }).then((r) => parse<any>(r, 'Failed to verify payment.')),
  listMyOrders: () => apiFetch('/orders/me').then((r) => parse<any[]>(r, 'Failed to load orders.')),
  listAllOrders: (studentId?: string) =>
    apiFetch(`/orders${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`).then((r) =>
      parse<any[]>(r, 'Failed to load orders.'),
    ),
  fulfillOrder: (id: string) =>
    apiFetch(`/orders/${id}/fulfill`, { method: 'POST' }).then((r) => parse<any>(r, 'Failed to fulfill order.')),
  requestRefund: (orderId: string, dto: { amountMinor?: number; reason: string }) =>
    apiFetch(`/orders/${orderId}/refund-request`, { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to request refund.'),
    ),
  approveRefund: (refundId: string) =>
    apiFetch(`/marketplace-refunds/${refundId}/approve`, { method: 'POST' }).then((r) =>
      parse<any>(r, 'Failed to approve refund.'),
    ),
  rejectRefund: (refundId: string, reason: string) =>
    apiFetch(`/marketplace-refunds/${refundId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }).then((r) => parse<any>(r, 'Failed to reject refund.')),
  listMyEnrollments: () => apiFetch('/enrollments/me').then((r) => parse<any[]>(r, 'Failed to load enrolled courses.')),
  listInstructorEnrollments: () =>
    apiFetch('/enrollments/instructor').then((r) => parse<any[]>(r, 'Failed to load course enrollments.')),

  // --- Internal Mailbox & Announcements ---
  getMessageDirectory: () =>
    apiFetch('/communication/directory').then((r) => parse<any[]>(r, 'Failed to load recipients.')),
  listMailbox: (folder = 'inbox') =>
    apiFetch(`/communication/mailbox?folder=${encodeURIComponent(folder)}`).then((r) =>
      parse<any[]>(r, 'Failed to load mailbox.'),
    ),
  sendMailboxMessage: (dto: { recipientIds: string[]; subject: string; body: string; priority?: string; isDraft?: boolean; parentId?: string }) =>
    apiFetch('/communication/mailbox', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to send message.'),
    ),
  markMessageRead: (id: string) =>
    apiFetch(`/communication/mailbox/${id}/read`, { method: 'PATCH' }).then((r) => parse<any>(r, 'Failed to update.')),
  moveMessageFolder: (id: string, folder: 'inbox' | 'archive' | 'trash') =>
    apiFetch(`/communication/mailbox/${id}/folder`, { method: 'PATCH', body: JSON.stringify({ folder }) }).then((r) =>
      parse<any>(r, 'Failed to move message.'),
    ),
  deleteMessageForMe: (id: string) =>
    apiFetch(`/communication/mailbox/${id}`, { method: 'DELETE' }).then((r) => parse<any>(r, 'Failed to delete.')),
  listMyAnnouncements: () =>
    apiFetch('/communication/announcements/me').then((r) => parse<any[]>(r, 'Failed to load announcements.')),
  acknowledgeAnnouncement: (id: string) =>
    apiFetch(`/communication/announcements/${id}/acknowledge`, { method: 'POST' }).then((r) =>
      parse<any>(r, 'Failed to acknowledge announcement.'),
    ),
  listAnnouncementsAdmin: () =>
    apiFetch('/communication/announcements').then((r) => parse<any[]>(r, 'Failed to load announcements.')),
  createAnnouncement: (dto: any) =>
    apiFetch('/communication/announcements', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create announcement.'),
    ),
  publishAnnouncement: (id: string) =>
    apiFetch(`/communication/announcements/${id}/publish`, { method: 'POST' }).then((r) =>
      parse<any>(r, 'Failed to publish announcement.'),
    ),

  // --- Certifications ---
  listCertificateTemplates: () =>
    apiFetch('/certificates/templates').then((r) => parse<any[]>(r, 'Failed to load templates.')),
  createCertificateTemplate: (dto: any) =>
    apiFetch('/certificates/templates', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create template.'),
    ),
  listMyCertificates: () => apiFetch('/certificates/me').then((r) => parse<any[]>(r, 'Failed to load certificates.')),
  listCertificates: (studentId?: string) =>
    apiFetch(`/certificates${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`).then((r) =>
      parse<any[]>(r, 'Failed to load certificates.'),
    ),
  issueCertificate: (dto: any) =>
    apiFetch('/certificates/issue', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to issue certificate.'),
    ),
  revokeCertificate: (id: string, reason: string) =>
    apiFetch(`/certificates/${id}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) }).then((r) =>
      parse<any>(r, 'Failed to revoke certificate.'),
    ),
  verifyCertificate: (code: string) =>
    apiFetch(`/certificates/verify/${encodeURIComponent(code)}`).then((r) =>
      parse<any>(r, 'Failed to verify certificate.'),
    ),

  // --- Hiring Partners & Career ---
  listHiringPartners: () => apiFetch('/career/partners').then((r) => parse<any[]>(r, 'Failed to load partners.')),
  createHiringPartner: (dto: any) =>
    apiFetch('/career/partners', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create hiring partner.'),
    ),
  listOpportunities: () =>
    apiFetch('/career/opportunities').then((r) => parse<any[]>(r, 'Failed to load opportunities.')),
  createOpportunity: (dto: any) =>
    apiFetch('/career/opportunities', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to create opportunity.'),
    ),
  listMyMatchedOpportunities: () =>
    apiFetch('/career/me/opportunities').then((r) => parse<any>(r, 'Failed to load matched opportunities.')),
  applyOpportunity: (id: string, dto: { resumeShared: boolean; resumeUrl?: string; portfolioUrl?: string; coverNote?: string }) =>
    apiFetch(`/career/opportunities/${id}/apply`, { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to apply.'),
    ),
  listCareerApplications: () =>
    apiFetch('/career/applications').then((r) => parse<any[]>(r, 'Failed to load applications.')),
  updateApplicationStatus: (id: string, dto: { status: string; feedback?: string; interviewAt?: string }) =>
    apiFetch(`/career/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Failed to update application.'),
    ),
  getPlacementAnalytics: () =>
    apiFetch('/career/analytics').then((r) => parse<any>(r, 'Failed to load placement analytics.')),

  // --- Zoho Migration Dry-Run ---
  listZohoImportJobs: () =>
    apiFetch('/zoho-import/jobs').then((r) => parse<any[]>(r, 'Failed to load import jobs.')),
  dryRunZohoImport: (dto: { category: string; fileName?: string; csvContent: string }) =>
    apiFetch('/zoho-import/dry-run', { method: 'POST', body: JSON.stringify(dto) }).then((r) =>
      parse<any>(r, 'Dry-run validation failed.'),
    ),

  // --- Real-Time Outbox ---
  getOutboxStats: () => apiFetch('/events/outbox-stats').then((r) => parse<any>(r, 'Failed to load outbox stats.')),
  getRecentEvents: () => apiFetch('/events/recent').then((r) => parse<any[]>(r, 'Failed to load recent events.')),
};
