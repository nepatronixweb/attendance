import { useEffect } from 'react';
import BrandLogo from './BrandLogo.jsx';
import { isPrivileged } from '../roles.js';
import { hasPermission } from '../permissions.js';

const VIEWS = {
  dashboard: 'Dashboard',
  'daily-tasks': 'Daily tasks',
  leave: 'Request leave',
  'create-employee': 'Create employee',
  'team-directory': 'Team directory',
  'admin-leave': 'Leave applications',
  inventory: 'Inventory',
};

export default function AppDrawer({ open, onClose, user, activeView, onNavigate, onLogout }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!user) return null;

  const isPrivilegedUser = isPrivileged(user.role);
  const canCreateEmployees = hasPermission(user, 'employees.create');
  const canViewDirectory = hasPermission(user, 'employees.read');
  const canManageLeave = hasPermission(user, 'leave.manage');
  const canAssignTasks = hasPermission(user, 'tasks.assign');
  const canManageInventory = hasPermission(user, 'inventory.manage');

  function go(view) {
    onNavigate(view);
    onClose();
  }

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'drawer-backdrop--open' : ''}`}
        aria-hidden={!open}
        onClick={onClose}
      />
      <aside
        className={`drawer-panel ${open ? 'drawer-panel--open' : ''}`}
        aria-hidden={!open}
        aria-label="Main menu"
      >
        <div className="drawer-header">
          <BrandLogo variant="drawer" />
          <div className="drawer-header__row">
            <span className="drawer-title">Menu</span>
            <button type="button" className="drawer-close" onClick={onClose} aria-label="Close menu">
              ×
            </button>
          </div>
        </div>
        <p className="drawer-user muted">
          {user.name}
          <br />
          <span style={{ fontSize: '0.85em' }}>{user.email}</span>
        </p>
        <nav className="drawer-nav">
          <button
            type="button"
            className={`drawer-link ${activeView === 'dashboard' ? 'drawer-link--active' : ''}`}
            onClick={() => go('dashboard')}
          >
            {VIEWS.dashboard}
          </button>
          <button
            type="button"
            className={`drawer-link ${activeView === 'daily-tasks' ? 'drawer-link--active' : ''}`}
            onClick={() => go('daily-tasks')}
          >
            {canAssignTasks ? 'Tasks' : VIEWS['daily-tasks']}
          </button>
          {!isPrivilegedUser ? (
            <button
              type="button"
              className={`drawer-link ${activeView === 'leave' ? 'drawer-link--active' : ''}`}
              onClick={() => go('leave')}
            >
              {VIEWS.leave}
            </button>
          ) : null}
          {canCreateEmployees ? (
            <button
              type="button"
              className={`drawer-link ${activeView === 'create-employee' ? 'drawer-link--active' : ''}`}
              onClick={() => go('create-employee')}
            >
              {VIEWS['create-employee']}
            </button>
          ) : null}
          {canViewDirectory ? (
            <button
              type="button"
              className={`drawer-link ${activeView === 'team-directory' ? 'drawer-link--active' : ''}`}
              onClick={() => go('team-directory')}
            >
              {VIEWS['team-directory']}
            </button>
          ) : null}
          {canManageLeave ? (
            <button
              type="button"
              className={`drawer-link ${activeView === 'admin-leave' ? 'drawer-link--active' : ''}`}
              onClick={() => go('admin-leave')}
            >
              {VIEWS['admin-leave']}
            </button>
          ) : null}
          {canManageInventory ? (
            <button
              type="button"
              className={`drawer-link ${activeView === 'inventory' ? 'drawer-link--active' : ''}`}
              onClick={() => go('inventory')}
            >
              {VIEWS.inventory}
            </button>
          ) : null}
        </nav>
        <div className="drawer-footer">
          <button
            type="button"
            className="drawer-link drawer-link--danger"
            onClick={() => {
              onLogout();
              onClose();
            }}
          >
            Log out
          </button>
        </div>
      </aside>
    </>
  );
}
