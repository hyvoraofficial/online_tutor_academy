// Exactly THREE primary portals for ScholarB Academy — no Super Admin portal and no standalone Parent portal.
export type UserRole = 'ACADEMY_ADMIN' | 'TEACHER' | 'STUDENT';

export const ROLES: Record<UserRole, { name: string; code: UserRole; landingPath: string }> = {
  ACADEMY_ADMIN: {
    name: 'Admin Portal',
    code: 'ACADEMY_ADMIN',
    landingPath: '/admin',
  },
  TEACHER: {
    name: 'Tutor / Instructor Portal',
    code: 'TEACHER',
    landingPath: '/tutor',
  },
  STUDENT: {
    name: 'Student Portal',
    code: 'STUDENT',
    landingPath: '/student',
  },
};
