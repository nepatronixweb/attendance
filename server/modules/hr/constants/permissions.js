import { isPrivilegedRole } from './roles.js';

/** Granular HR capabilities (stored on Employee.permissions for non-privileged roles). */
export const PERMISSION_VALUES = [
  'employees.create',
  'employees.read',
  'workforce.read',
  'leave.manage',
  'tasks.assign',
  'inventory.manage',
];

export const ALL_PERMISSIONS = [...PERMISSION_VALUES];

/** Effective permission list: privileged roles get everything; others get stored subset. */
export function effectivePermissions(role, stored = []) {
  if (isPrivilegedRole(role)) return ALL_PERMISSIONS;
  const allowed = new Set(PERMISSION_VALUES);
  return [...new Set((Array.isArray(stored) ? stored : []).filter((p) => allowed.has(p)))];
}

export function hasPermission(role, storedPermissions, permission) {
  return effectivePermissions(role, storedPermissions).includes(permission);
}
