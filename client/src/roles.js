/** Mirrors server/modules/hr/constants/roles.js */

export const PRIVILEGED_ROLES = ['admin', 'CEO', 'HR'];

export const WORKFORCE_ROLES = ['employee', 'Department Head', 'project manager'];

/** Role select options (value stored in DB). */
export const ROLE_OPTIONS = [
  { value: 'employee', label: 'Employee' },
  { value: 'CEO', label: 'CEO' },
  { value: 'HR', label: 'HR' },
  { value: 'Department Head', label: 'Department Head' },
  { value: 'project manager', label: 'Project manager' },
  { value: 'admin', label: 'Admin (legacy)' },
];

export function isPrivileged(role) {
  return PRIVILEGED_ROLES.includes(role);
}

export function isWorkforceStaff(role) {
  return WORKFORCE_ROLES.includes(role);
}

/** CSS modifier: privileged vs everyone else */
export function rolePillKind(role) {
  return isPrivileged(role) ? 'admin' : 'employee';
}
