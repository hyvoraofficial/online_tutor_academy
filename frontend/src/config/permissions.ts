export type PermissionCode =
  | 'users:create' | 'users:read' | 'users:update' | 'users:delete'
  | 'students:create' | 'students:read' | 'students:update' | 'students:delete'
  | 'teachers:create' | 'teachers:read' | 'teachers:update' | 'teachers:delete' | 'teachers:manage'
  | 'courses:create' | 'courses:read' | 'courses:update' | 'courses:delete'
  | 'batches:create' | 'batches:read' | 'batches:update' | 'batches:delete'
  | 'attendance:create' | 'attendance:read' | 'attendance:update'
  | 'fees:manage' | 'finance:manage' | 'payments:create' | 'payments:read'
  | 'assignments:manage' | 'submissions:grade' | 'submissions:submit'
  | 'exams:manage' | 'results:manage' | 'results:read'
  | 'crm:read' | 'crm:manage'
  | 'admissions:read' | 'admissions:manage'
  | 'demos:read' | 'demos:create' | 'demos:manage'
  | 'sessions:read' | 'packages:read' | 'progress:read'
  | 'communication:read' | 'communication:create'
  | 'support:read' | 'support:create'
  | 'website:manage' | 'enquiries:read' | 'logs:read';

export const ROLE_PERMISSIONS: Record<string, PermissionCode[]> = {
  ACADEMY_ADMIN: [
    'users:create', 'users:read', 'users:update', 'users:delete',
    'students:create', 'students:read', 'students:update', 'students:delete',
    'teachers:create', 'teachers:read', 'teachers:update', 'teachers:delete', 'teachers:manage',
    'courses:create', 'courses:read', 'courses:update', 'courses:delete',
    'batches:create', 'batches:read', 'batches:update', 'batches:delete',
    'attendance:create', 'attendance:read', 'attendance:update',
    'fees:manage', 'finance:manage', 'payments:read', 'payments:create',
    'assignments:manage', 'submissions:grade',
    'exams:manage', 'results:manage', 'results:read',
    'crm:read', 'crm:manage',
    'admissions:read', 'admissions:manage',
    'demos:read', 'demos:create', 'demos:manage',
    'sessions:read', 'packages:read', 'progress:read',
    'communication:read', 'communication:create',
    'support:read', 'support:create',
    'website:manage', 'enquiries:read', 'logs:read',
  ],
  TEACHER: [
    'users:read', 'students:read',
    'attendance:create', 'attendance:read', 'attendance:update',
    'assignments:manage', 'submissions:grade',
    'exams:manage', 'results:manage', 'results:read',
    'demos:read', 'sessions:read', 'progress:read',
    'communication:read', 'communication:create',
    'support:read', 'support:create',
  ],
  STUDENT: [
    'users:read', 'attendance:read',
    'payments:read', 'submissions:submit', 'results:read',
    'sessions:read', 'packages:read', 'progress:read',
    'communication:read', 'communication:create',
    'support:read', 'support:create',
  ],
  PARENT: [
    'students:read', 'attendance:read', 'results:read',
    'payments:read', 'payments:create',
    'demos:create', 'demos:read',
    'sessions:read', 'packages:read', 'progress:read',
    'communication:read', 'communication:create',
    'support:read', 'support:create',
  ],
};

export function hasPermission(role: string, permission: PermissionCode): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes(permission);
}
