/** Allowed values for Employee.role (MongoDB + API). */
export const EMPLOYEE_ROLE_VALUES = [
  'employee',
  'CEO',
  'HR',
  'Department Head',
  'project manager',
  'admin', // legacy; prefer HR for new accounts
];

/** Can use HR admin routes (create staff, directory, leave approvals, workforce, assign tasks). */
export const PRIVILEGED_ROLES = ['admin', 'CEO', 'HR'];

/** Included in payroll / workforce summaries / absence cron / task assignment targets. */
export const WORKFORCE_ROLES = ['employee', 'Department Head', 'project manager'];

export function isPrivilegedRole(role) {
  return PRIVILEGED_ROLES.includes(role);
}

export function isWorkforceRole(role) {
  return WORKFORCE_ROLES.includes(role);
}
