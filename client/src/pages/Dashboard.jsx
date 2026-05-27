import { useCallback, useEffect, useState } from 'react';
import { api, API_BASE } from '../api';
import { fmtNpr } from '../formatNpr';
import DashboardOverviewCharts from '../components/DashboardOverviewCharts.jsx';
import AdminWorkforceCharts from '../components/AdminWorkforceCharts.jsx';
import { isPrivileged } from '../roles.js';
import { hasPermission } from '../permissions.js';

function fmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function statusClass(s) {
  if (s === 'Present') return 'present';
  if (s === 'Absent') return 'absent';
  if (s === 'Half-day') return 'half';
  return '';
}

/** Attendance stats, today, and actions (check-in, export). */
function AttendanceBlock({
  title,
  dash,
  dashError,
  user,
  today,
  busy,
  onCheckIn,
  onCheckOut,
  onRefresh,
  onExportCsv,
}) {
  return (
    <>
      {title ? <h2 style={{ marginTop: 0 }}>{title}</h2> : null}
      {dashError ? <div className="alert error">{dashError}</div> : null}

      {!isPrivileged(user?.role) && user?.salary != null ? (
        <p className="muted" style={{ marginBottom: '1rem' }}>
          Monthly gross: <strong>{fmtNpr(user.salary, { zeroAsDash: false })}</strong>
          {user.netSalaryAfterTds != null && user.tdsAmount != null ? (
            <>
              <br />
              <span style={{ fontSize: '0.88em' }}>
                TDS ({user.tdsRatePercent ?? 1.5}%): {fmtNpr(user.tdsAmount, { zeroAsDash: false })} · Net take-home:{' '}
                <strong>{fmtNpr(user.netSalaryAfterTds, { zeroAsDash: false })}</strong>
              </span>
            </>
          ) : null}
        </p>
      ) : null}

      {dash ? (
        <>
          <p className="dashboard-section-label">Attendance</p>
          <div className="grid-stats">
            <div className="stat salary">
              <label>Receivable this month</label>
              <strong>{fmtNpr(dash.receivableSalary, { zeroAsDash: false })}</strong>
            </div>
            <div className="stat">
              <label>Present (full days)</label>
              <strong>{dash.fullPresentDays ?? 0}</strong>
            </div>
            <div className="stat">
              <label>Half-day</label>
              <strong>{dash.halfDays ?? 0}</strong>
            </div>
            <div className="stat">
              <label>Absent</label>
              <strong>{dash.absentDays}</strong>
            </div>
            <div className="stat">
              <label>Present (weighted)</label>
              <strong>{dash.presentDays}</strong>
            </div>
            <div className="stat">
              <label>Days in period</label>
              <strong>{dash.totalDays}</strong>
            </div>
          </div>

          <p className="dashboard-section-label">Tasks (this month)</p>
          <div className="grid-stats">
            <div className="stat">
              <label>Completed</label>
              <strong>{dash.taskSummary?.completed ?? 0}</strong>
            </div>
            <div className="stat">
              <label>Ongoing</label>
              <strong>{dash.taskSummary?.ongoing ?? 0}</strong>
            </div>
            <div className="stat">
              <label>Accepted</label>
              <strong>{dash.taskSummary?.accepted ?? dash.taskSummary?.pending ?? 0}</strong>
            </div>
            <div className="stat">
              <label>Total assigned</label>
              <strong>{dash.taskSummary?.total ?? 0}</strong>
            </div>
          </div>

          <DashboardOverviewCharts
            fullPresent={dash.fullPresentDays ?? 0}
            halfDay={dash.halfDays ?? 0}
            absent={dash.absentDays}
            taskCompleted={dash.taskSummary?.completed ?? 0}
            taskOngoing={dash.taskSummary?.ongoing ?? 0}
            taskAccepted={dash.taskSummary?.accepted ?? dash.taskSummary?.pending ?? 0}
          />

          <div className="today-panel__head">
            <h3 className="today-panel__title">Today</h3>
            <button
              type="button"
              className="primary today-panel__checkin"
              onClick={onCheckIn}
              disabled={busy || today?.checkInTime}
            >
              Check in
            </button>
          </div>
          <p style={{ margin: '0.5rem 0' }}>
            Status:{' '}
            {today?.status ? (
              <span className={`badge ${statusClass(today.status)}`}>{today.status}</span>
            ) : (
              'No record yet'
            )}
            {today?.lateCheckIn ? (
              <span className="muted" style={{ marginLeft: '0.5rem' }}>
                (late check-in)
              </span>
            ) : null}
          </p>
          <p className="muted">
            Check-in: {fmtTime(today?.checkInTime)} · Check-out: {fmtTime(today?.checkOutTime)}
          </p>

          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={onCheckOut}
              disabled={busy || !today?.checkInTime || today?.checkOutTime}
            >
              Check out
            </button>
            <button type="button" className="secondary" onClick={onRefresh} disabled={busy}>
              Refresh
            </button>
            <button type="button" className="secondary" onClick={onExportCsv}>
              Export CSV
            </button>
          </div>
        </>
      ) : dashError ? null : (
        <p className="muted">Loading…</p>
      )}
    </>
  );
}

export default function Dashboard({ user, onLogout }) {
  /** CEO/HR/admin: company dashboard only, no personal attendance block. */
  const hidePersonalDashboard = isPrivileged(user?.role);
  /** Workforce KPIs: exec roles or explicit permission. */
  const showWorkforceKpis = isPrivileged(user?.role) || hasPermission(user, 'workforce.read');

  const [dash, setDash] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyMonth, setHistoryMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [historySummary, setHistorySummary] = useState(null);
  const [workforceMonth, setWorkforceMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [workforce, setWorkforce] = useState(null);
  const [dashError, setDashError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [workforceError, setWorkforceError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDashboard = useCallback(async () => {
    setDashError('');
    try {
      const d = await api('/hr/dashboard');
      setDash(d);
    } catch (e) {
      setDash(null);
      setDashError(e.message || 'Could not load dashboard');
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryError('');
    try {
      const [y, m] = historyMonth.split('-').map(Number);
      const data = await api(`/hr/attendance/history?year=${y}&month=${m}`);
      setHistory(data.records || []);
      setHistorySummary(data.summary || null);
    } catch (e) {
      setHistory([]);
      setHistorySummary(null);
      setHistoryError(e.message || 'Could not load attendance history');
    }
  }, [historyMonth]);

  const loadWorkforceSummary = useCallback(async () => {
    setWorkforceError('');
    try {
      const [y, m] = workforceMonth.split('-').map(Number);
      const data = await api(`/hr/admin/workforce-summary?year=${y}&month=${m}`);
      setWorkforce(data);
    } catch (e) {
      setWorkforce(null);
      setWorkforceError(e.message || 'Could not load workforce summary');
    }
  }, [workforceMonth]);

  const refreshAll = useCallback(async () => {
    const parts = [];
    if (showWorkforceKpis) parts.push(loadWorkforceSummary());
    if (!hidePersonalDashboard) parts.push(loadDashboard(), loadHistory());
    await Promise.all(parts);
  }, [loadDashboard, loadHistory, loadWorkforceSummary, hidePersonalDashboard, showWorkforceKpis]);

  useEffect(() => {
    if (hidePersonalDashboard) return;
    loadDashboard();
  }, [loadDashboard, hidePersonalDashboard]);

  useEffect(() => {
    if (hidePersonalDashboard) return;
    loadHistory();
  }, [hidePersonalDashboard, loadHistory]);

  useEffect(() => {
    if (!showWorkforceKpis) return;
    loadWorkforceSummary();
  }, [showWorkforceKpis, loadWorkforceSummary]);

  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => reject(new Error('Location permission required for check-in')),
        { enableHighAccuracy: true, timeout: 15000 }
      );
    });
  }

  async function checkIn() {
    setBusy(true);
    setDashError('');
    try {
      const { lat, lng } = await getPosition();
      await api('/hr/attendance/check-in', {
        method: 'POST',
        body: JSON.stringify({ lat, lng }),
      });
      await loadDashboard();
      await loadHistory();
    } catch (e) {
      setDashError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function checkOut() {
    setBusy(true);
    setDashError('');
    try {
      await api('/hr/attendance/check-out', { method: 'POST', body: '{}' });
      await loadDashboard();
      await loadHistory();
    } catch (e) {
      setDashError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    setDashError('');
    try {
      const [y, m] = historyMonth.split('-').map(Number);
      const res = await fetch(`${API_BASE}/hr/attendance/export?year=${y}&month=${m}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-${y}-${String(m).padStart(2, '0')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setDashError(e.message);
    }
  }

  const today = dash?.today;

  return (
    <div className="page">
      {!hidePersonalDashboard ? (
        <div className="card">
          <h2 className="card-title">My dashboard</h2>
          <p className="card-desc">Attendance, salary summary, and today&apos;s check-in.</p>
          <AttendanceBlock
            title=""
            dash={dash}
            dashError={dashError}
            user={user}
            today={today}
            busy={busy}
            onCheckIn={checkIn}
            onCheckOut={checkOut}
            onRefresh={refreshAll}
            onExportCsv={exportCsv}
          />
        </div>
      ) : null}

      {showWorkforceKpis ? (
        <div className="admin-dashboard">
          <header className="page-header">
            <p className="page-header__kicker">Admin</p>
            <h1 className="page-header__title">Workforce overview</h1>
            <p className="page-header__desc">Payroll, attendance, and leave metrics for the selected month.</p>
          </header>

          <div className="admin-workforce-toolbar card card--admin">
            <div className="admin-workforce-toolbar__inner">
              <div className="field-group" style={{ marginBottom: 0, minWidth: 200 }}>
                <label className="field" htmlFor="workforce-month">
                  Summary month
                </label>
                <input
                  id="workforce-month"
                  type="month"
                  value={workforceMonth}
                  onChange={(e) => setWorkforceMonth(e.target.value)}
                />
              </div>
              <button type="button" className="btn btn-secondary" onClick={loadWorkforceSummary}>
                Refresh summary
              </button>
            </div>
          </div>

          {workforceError ? <div className="alert error">{workforceError}</div> : null}

          <section className="admin-kpi-strip admin-kpi-strip--3" aria-label="Payroll and attendance summary">
            <article className="admin-kpi admin-kpi--accent">
              <span className="admin-kpi__label">Employee attendance (units)</span>
              <strong className="admin-kpi__value">
                {workforce != null ? workforce.totalPresentUnits.toLocaleString() : '—'}
              </strong>
            </article>
            <article className="admin-kpi">
              <span className="admin-kpi__label">Total payable (monthly)</span>
              <strong className="admin-kpi__value">
                {workforce != null ? fmtNpr(workforce.totalPayableMonthly, { zeroAsDash: false }) : '—'}
              </strong>
            </article>
            <article className="admin-kpi admin-kpi--success">
              <span className="admin-kpi__label">Accrued by attendance (to date)</span>
              <strong className="admin-kpi__value">
                {workforce != null
                  ? fmtNpr(workforce.totalAccruedByAttendanceTillDate, { zeroAsDash: false })
                  : '—'}
              </strong>
            </article>
          </section>

          <section className="admin-kpi-strip admin-kpi-strip--3" aria-label="Attendance and leave totals">
            <article className="admin-kpi">
              <span className="admin-kpi__label">Total absent (days)</span>
              <strong className="admin-kpi__value">
                {workforce != null ? workforce.totalAbsentDays?.toLocaleString() ?? '0' : '—'}
              </strong>
            </article>
            <article className="admin-kpi admin-kpi--accent">
              <span className="admin-kpi__label">Total present (full days)</span>
              <strong className="admin-kpi__value">
                {workforce != null ? workforce.totalFullPresentDays?.toLocaleString() ?? '0' : '—'}
              </strong>
            </article>
            <article className="admin-kpi admin-kpi--success">
              <span className="admin-kpi__label">Leave applications</span>
              <strong className="admin-kpi__value">
                {workforce != null ? workforce.totalLeaveApplications?.toLocaleString() ?? '0' : '—'}
              </strong>
            </article>
          </section>

          {workforce != null && !workforceError ? (
            <AdminWorkforceCharts
              totalPresentUnits={workforce.totalPresentUnits}
              totalAbsentDays={workforce.totalAbsentDays}
              totalLeaveApplications={workforce.totalLeaveApplications}
              employeeBreakdown={workforce.employeeBreakdown}
            />
          ) : null}
        </div>
      ) : null}

      {!hidePersonalDashboard ? (
        <div className="card card--admin">
          <div className="admin-section__head">
            <div className="admin-section__titles">
              <h2 className="admin-section__title">Attendance history</h2>
              <p className="admin-section__subtitle">Monthly breakdown with deductions and status.</p>
            </div>
          </div>
          <div className="admin-section__body">
          <div className="admin-toolbar" style={{ borderBottom: 'none', paddingTop: 0 }}>
            <div className="field-group admin-toolbar__field">
              <label className="field" htmlFor="history-month">
                Reporting month
              </label>
              <input
                id="history-month"
                type="month"
                value={historyMonth}
                onChange={(e) => setHistoryMonth(e.target.value)}
              />
            </div>
            <button type="button" className="btn btn-secondary" onClick={loadHistory}>
              Refresh data
            </button>
            <button type="button" className="btn btn-ghost" onClick={exportCsv}>
              Export CSV
            </button>
          </div>
          {historySummary?.dailyRate != null ? (
            <p className="muted" style={{ marginBottom: '1rem' }}>
              Per-day rate (this month): <strong>{fmtNpr(historySummary.dailyRate, { zeroAsDash: false })}</strong>
              {' · '}
              Total deductions (sum of rows):{' '}
              <strong>{fmtNpr(historySummary.totalDeductions ?? 0, { zeroAsDash: false })}</strong>
            </p>
          ) : historySummary?.monthlySalary != null ? (
            <p className="muted" style={{ marginBottom: '1rem' }}>
              Contract salary on file:{' '}
              <strong>{fmtNpr(historySummary.monthlySalary ?? 0, { zeroAsDash: false })}</strong>
            </p>
          ) : null}
          {historyError ? <div className="alert error">{historyError}</div> : null}
          {history.length === 0 && !historyError ? (
            <p className="muted">No attendance rows for this month.</p>
          ) : (
            <div className="table-scroll">
              <table className="history">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Status</th>
                    <th scope="col">In</th>
                    <th scope="col">Out</th>
                    <th scope="col">Late</th>
                    <th scope="col">Deduction</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((row) => (
                    <tr key={row._id}>
                      <td>{row.dateKey}</td>
                      <td>
                        <span className={`badge ${statusClass(row.status)}`}>{row.status}</span>
                      </td>
                      <td>{fmtTime(row.checkInTime)}</td>
                      <td>{fmtTime(row.checkOutTime)}</td>
                      <td>{row.lateCheckIn ? 'Yes' : '—'}</td>
                      <td>{fmtNpr(row.deductionAmount, { zeroAsDash: true })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </div>
      ) : null}

      <footer className="page-footer">
        <button type="button" className="btn btn-outline" onClick={onLogout}>
          Sign out
        </button>
      </footer>
    </div>
  );
}
