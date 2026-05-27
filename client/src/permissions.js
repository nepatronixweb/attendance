/** Must match server/modules/hr/constants/permissions.js */
import { isPrivileged } from './roles.js';

export const PERMISSION_VALUES = [
  'employees.create',
  'employees.read',
  'workforce.read',
  'leave.manage',
  'tasks.assign',
  'inventory.manage',
];

export const PERMISSION_OPTIONS = [
  {
    value: 'employees.create',
    label: 'Create employees',
    description: 'Add new accounts and set their roles, department, and permissions.',
  },
  {
    value: 'employees.read',
    label: 'Team directory',
    description: 'View the employee list (needed to assign tasks).',
  },
  {
    value: 'workforce.read',
    label: 'Workforce dashboard',
    description: 'Company-wide attendance and payroll summary on the main dashboard.',
  },
  {
    value: 'leave.manage',
    label: 'Leave applications',
    description: 'Review and approve or reject leave requests.',
  },
  {
    value: 'tasks.assign',
    label: 'Assign tasks',
    description: 'Create and track daily tasks for line staff.',
  },
  {
    value: 'inventory.manage',
    label: 'Inventory',
    description: 'Track components taken and returned.',
  },
];

export function hasPermission(user, permission) {
  if (!user) return false;
  if (isPrivileged(user.role)) return true;
  return (user.permissions || []).includes(permission);
}

/** Whether the current user may grant this permission to someone else. */
export function canGrantPermission(user, permission) {
  if (!user) return false;
  if (isPrivileged(user.role)) return true;
  return (user.permissions || []).includes(permission);
}
