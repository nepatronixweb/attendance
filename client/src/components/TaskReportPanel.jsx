import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { taskStatusBadgeClass, taskStatusLabel } from '../taskLabels.js';

function fmtDt(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

function monthNow() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function fmtMonthLabel(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '';
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function StatCard({ variant, label, value, hint }) {
  return (
    <article className={`task-stat task-stat--${variant}`}>
      <div className="task-stat__icon" aria-hidden>
        {variant === 'completed' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {variant === 'ongoing' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" strokeLinecap="round" />
          </svg>
        )}
        {variant === 'accepted' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="4" y="4" width="16" height="16" rx="3" />
            <path d="M8 12h8" strokeLinecap="round" />
          </svg>
        )}
        {variant === 'total' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <div className="task-stat__body">
        <span className="task-stat__label">{label}</span>
        <strong className="task-stat__value">{value}</strong>
        {hint ? <span className="task-stat__hint">{hint}</span> : null}
      </div>
    </article>
  );
}

export default function TaskReportPanel() {
  const [month, setMonth] = useState(monthNow);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await api(`/hr/tasks/report?month=${encodeURIComponent(month)}`);
      setReport(data);
    } catch (e) {
      setReport(null);
      setError(e.message || 'Could not load report');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const s = report?.summary;
  const monthLabel = fmtMonthLabel(month);

  const completionPct = useMemo(() => {
    if (!s?.total) return 0;
    return Math.round((s.completed / s.total) * 100);
  }, [s]);

  const hasData = Boolean(s?.total > 0 || report?.byEmployee?.length || report?.tasks?.length);
  const showEmpty = !loading && report && !hasData && !error;

  return (
    <div className="card card--admin task-report-panel">
      <div className="task-report-panel__hero">
        <div className="task-report-panel__hero-text">
          <h2 className="task-report-panel__title">Task report</h2>
          <p className="task-report-panel__desc">
            Monthly completion summary for <strong>{monthLabel}</strong>
          </p>
        </div>
        <div className="task-report-panel__toolbar">
          <div className="field-group task-report-panel__month">
            <label className="field" htmlFor="task-report-month">
              Month
            </label>
            <input
              id="task-report-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary task-report-panel__refresh"
            onClick={load}
            disabled={loading}
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="task-report-panel__body">
        {error ? <div className="alert error">{error}</div> : null}

        {loading && !report ? (
          <div className="task-report-loading muted">Loading report…</div>
        ) : null}

        {s ? (
          <>
            {s.total > 0 ? (
              <div className="task-report-progress">
                <div className="task-report-progress__labels">
                  <span className="task-report-progress__title">Completion rate</span>
                  <strong className="task-report-progress__pct">{completionPct}%</strong>
                </div>
                <div
                  className="task-report-progress__track"
                  role="progressbar"
                  aria-valuenow={completionPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="task-report-progress__fill" style={{ width: `${completionPct}%` }} />
                </div>
                <p className="task-report-progress__meta muted">
                  {s.completed} of {s.total} tasks completed
                </p>
              </div>
            ) : null}

            <section className="task-report-stats" aria-label="Task totals">
              <StatCard variant="completed" label="Completed" value={s.completed} />
              <StatCard variant="ongoing" label="Ongoing" value={s.ongoing} />
              <StatCard variant="accepted" label="Accepted" value={s.accepted} />
              <StatCard variant="total" label="Total tasks" value={s.total} hint="Assigned this month" />
            </section>
          </>
        ) : null}

        {showEmpty ? (
          <div className="task-report-empty">
            <div className="task-report-empty__icon" aria-hidden>
              <svg viewBox="0 0 64 64" fill="none">
                <rect x="12" y="8" width="40" height="48" rx="6" stroke="currentColor" strokeWidth="2" opacity="0.35" />
                <path d="M22 22h20M22 32h14M22 42h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
                <circle cx="48" cy="48" r="12" fill="var(--accent-subtle)" stroke="var(--accent)" strokeWidth="2" />
                <path d="M44 48h8M48 44v8" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <h3 className="task-report-empty__title">No tasks in {monthLabel}</h3>
            <p className="task-report-empty__text muted">
              Assign daily tasks to your team to track acceptance, progress, and completion here.
            </p>
          </div>
        ) : null}

        {report?.byEmployee?.length > 0 ? (
          <section className="task-report-section">
            <div className="task-report-section__head">
              <h3 className="task-report-section__title">By employee</h3>
              <span className="task-report-section__count muted">{report.byEmployee.length} people</span>
            </div>
            <div className="table-scroll">
              <table className="data-table task-report-table">
                <thead>
                  <tr>
                    <th scope="col">Employee</th>
                    <th scope="col" className="data-table__num">Accepted</th>
                    <th scope="col" className="data-table__num">Ongoing</th>
                    <th scope="col" className="data-table__num">Completed</th>
                    <th scope="col" className="data-table__num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {report.byEmployee.map((row) => (
                    <tr key={row.employeeId || row.email}>
                      <td>
                        <span className="task-report-emp__name">{row.name}</span>
                        {row.email ? <span className="task-report-emp__email muted">{row.email}</span> : null}
                      </td>
                      <td className="data-table__num">{row.accepted}</td>
                      <td className="data-table__num">{row.ongoing}</td>
                      <td className="data-table__num data-table__strong">{row.completed}</td>
                      <td className="data-table__num">{row.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {report?.tasks?.length > 0 ? (
          <section className="task-report-section">
            <div className="task-report-section__head">
              <h3 className="task-report-section__title">All tasks</h3>
              <span className="task-report-section__count muted">{report.tasks.length} records</span>
            </div>
            <div className="table-scroll">
              <table className="data-table task-report-table task-report-table--wide">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Time</th>
                    <th scope="col">Employee</th>
                    <th scope="col">Task</th>
                    <th scope="col">Status</th>
                    <th scope="col">Started</th>
                    <th scope="col">Completed</th>
                    <th scope="col">Assigned by</th>
                  </tr>
                </thead>
                <tbody>
                  {report.tasks.map((t) => (
                    <tr key={t._id}>
                      <td className="mono">{t.dateKey}</td>
                      <td>{t.timeDue?.trim() ? t.timeDue : '—'}</td>
                      <td className="data-table__strong">{t.employeeId?.name || '—'}</td>
                      <td>
                        <span className="task-report-task__title">{t.title}</span>
                        {t.notes ? <span className="task-report-task__notes muted">{t.notes}</span> : null}
                      </td>
                      <td>
                        <span className={`badge ${taskStatusBadgeClass(t.status)}`}>
                          {taskStatusLabel(t.status)}
                        </span>
                      </td>
                      <td className="task-report-table__dt muted">{fmtDt(t.startedAt)}</td>
                      <td className="task-report-table__dt muted">{fmtDt(t.completedAt)}</td>
                      <td className="task-report-table__dt muted">{t.assignedBy?.name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
