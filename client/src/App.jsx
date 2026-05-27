import { useState, useEffect } from 'react';
import { getToken, getUser, setSession } from './api';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Leave from './pages/Leave.jsx';
import CreateEmployee from './pages/CreateEmployee.jsx';
import DailyTasksPage from './pages/DailyTasksPage.jsx';
import TeamDirectoryPage from './pages/TeamDirectoryPage.jsx';
import AdminLeavePage from './pages/AdminLeavePage.jsx';
import InventoryPage from './pages/InventoryPage.jsx';
import AppDrawer from './components/AppDrawer.jsx';
import BrandLogo from './components/BrandLogo.jsx';
import { isPrivileged } from './roles.js';
import { hasPermission } from './permissions.js';

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('login');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const t = getToken();
    const u = getUser();
    if (t && u) {
      setUser(u);
      setView('dashboard');
    }
  }, []);

  function onLoggedIn(u) {
    setUser(u);
    setView('dashboard');
  }

  function onLogout() {
    setSession(null, null);
    setUser(null);
    setView('login');
    setDrawerOpen(false);
  }

  function navigateTo(next) {
    if (next === 'create-employee' && !hasPermission(user, 'employees.create')) return;
    if (next === 'leave' && isPrivileged(user?.role)) return;
    if (next === 'team-directory' && !hasPermission(user, 'employees.read')) return;
    if (next === 'admin-leave' && !hasPermission(user, 'leave.manage')) return;
    if (next === 'inventory' && !hasPermission(user, 'inventory.manage')) return;
    setView(next);
  }

  const pageTitle =
    view === 'dashboard'
      ? isPrivileged(user?.role)
        ? 'Admin dashboard'
        : 'Dashboard'
      : view === 'daily-tasks'
        ? hasPermission(user, 'tasks.assign')
          ? 'Tasks'
          : 'Daily tasks'
        : view === 'leave'
          ? 'Leave'
          : view === 'create-employee'
            ? 'Create employee'
            : view === 'team-directory'
              ? 'Team directory'
              : view === 'admin-leave'
                ? 'Leave applications'
                : view === 'inventory'
                  ? 'Inventory'
                  : '';

  return (
    <div className="app-shell">
      {user ? (
        <header className="app-bar">
          <button
            type="button"
            className="menu-btn"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <span className="menu-btn__icon" aria-hidden>
              <span />
              <span />
              <span />
            </span>
          </button>
          <div className="logo app-bar__center app-bar__brand">
            <BrandLogo variant="header" />
            {pageTitle ? <span className="app-bar__page"> · {pageTitle}</span> : null}
          </div>
          <div className="nav-actions app-bar__end">
            <span className="role-badge">{user.role}</span>
          </div>
        </header>
      ) : null}

      <AppDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        activeView={view}
        onNavigate={navigateTo}
        onLogout={onLogout}
      />

      {view === 'login' ? (
        <Login onLoggedIn={onLoggedIn} />
      ) : (
        <main className="app-main">
          {view === 'dashboard' && user ? (
            <Dashboard user={user} onLogout={onLogout} />
          ) : null}
          {view === 'daily-tasks' && user ? <DailyTasksPage user={user} /> : null}
          {view === 'leave' && user && !isPrivileged(user.role) ? (
            <Leave onBack={() => setView('dashboard')} />
          ) : null}
          {view === 'create-employee' && hasPermission(user, 'employees.create') ? (
            <CreateEmployee onBack={() => setView('dashboard')} user={user} />
          ) : null}
          {view === 'team-directory' && hasPermission(user, 'employees.read') ? (
            <TeamDirectoryPage onBack={() => setView('dashboard')} />
          ) : null}
          {view === 'admin-leave' && hasPermission(user, 'leave.manage') ? (
            <AdminLeavePage onBack={() => setView('dashboard')} />
          ) : null}
          {view === 'inventory' && hasPermission(user, 'inventory.manage') ? (
            <InventoryPage onBack={() => setView('dashboard')} />
          ) : null}
        </main>
      )}
    </div>
  );
}
