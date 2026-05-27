import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api';
import { fmtNpr } from '../formatNpr';
import { isPrivileged, isWorkforceStaff, rolePillKind } from '../roles.js';
import { PERMISSION_OPTIONS } from '../permissions.js';

function fmtJoin(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

function getInitials(name) {
  if (!name?.trim()) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase();
}

function DetailRow({ label, value }) {
  return (
    <div className="employee-detail-row">
      <span className="employee-detail-row__label">{label}</span>
      <span className="employee-detail-row__value">{value}</span>
    </div>
  );
}

function nepalPayrollFromEmp(emp) {
  const gross = Number(emp.salary) || 0;
  const r = Number(emp.tdsRatePercent);
  const rate = Number.isFinite(r) ? r : 1.5;
  if (emp.tdsAmount != null && emp.netSalaryAfterTds != null) {
    return { rate, tds: Number(emp.tdsAmount), net: Number(emp.netSalaryAfterTds) };
  }
  const tds = Math.round(((gross * rate) / 100) * 100) / 100;
  const net = Math.round((gross - tds) * 100) / 100;
  return { rate, tds, net };
}

function formatHrAccess(emp) {
  if (isPrivileged(emp.role)) return 'All features (executive role)';
  const list = emp.permissions || [];
  if (!list.length) return '—';
  return list.map((p) => PERMISSION_OPTIONS.find((o) => o.value === p)?.label || p).join(', ');
}

function EmployeeDetailModal({ employee, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  if (!employee) return null;

  const initials = getInitials(employee.name);

  const hasGeo =
    employee.officeLat != null &&
    employee.officeLng != null &&
    employee.officeRadiusMeters != null &&
    employee.officeRadiusMeters > 0;

  const ad = Number(employee.absenceDeductionPerDay);
  const absenceDisplay =
    Number.isFinite(ad) && ad > 0 ? fmtNpr(ad) : 'Auto (salary ÷ days to present)';

  const pay = nepalPayrollFromEmp(employee);

  const modal = (
    <div className="employee-modal-root" role="dialog" aria-modal="true" aria-labelledby="employee-modal-title">
      <button type="button" className="employee-modal-backdrop" aria-label="Close" onClick={onClose} />
      <div className="employee-modal card">
        <div className="employee-modal__head">
          <h2 id="employee-modal-title" className="employee-modal__title">
            Profile
          </h2>
          <button type="button" className="employee-modal__close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="employee-modal__hero">
          <div className="team-avatar team-avatar--lg" aria-hidden>
            {initials}
          </div>
          <div className="employee-modal__hero-text">
            <p className="employee-modal__hero-name">{employee.name || '—'}</p>
            <p className="employee-modal__hero-email muted">{employee.email || '—'}</p>
            <span className={`role-pill role-pill--${rolePillKind(employee.role)}`}>
              {employee.role || '—'}
            </span>
          </div>
        </div>
        <div className="employee-detail-form">
          <DetailRow label="Monthly gross (NPR)" value={fmtNpr(employee.salary ?? 0)} />
          <DetailRow label="TDS rate" value={`${pay.rate}% (Nepal)`} />
          <DetailRow label="TDS amount (NPR)" value={fmtNpr(pay.tds, { zeroAsDash: false })} />
          <DetailRow label="Net take-home (NPR)" value={fmtNpr(pay.net, { zeroAsDash: false })} />
          <DetailRow label="Department" value={employee.department?.trim() ? employee.department : '—'} />
          <DetailRow label="HR access" value={formatHrAccess(employee)} />
          <DetailRow label="Joining date" value={fmtJoin(employee.joiningDate)} />
          <DetailRow label="Days to present (per month)" value={String(employee.workDaysPerMonth ?? 22)} />
          <DetailRow label="Absence deduction (per day)" value={absenceDisplay} />
          <DetailRow
            label="Office WiFi / IP"
            value={employee.officeWifiIp?.trim() ? employee.officeWifiIp : '— (use server default)'}
          />
          <DetailRow
            label="Office location"
            value={
              hasGeo
                ? `${employee.officeLat}, ${employee.officeLng} · radius ${employee.officeRadiusMeters} m`
                : '—'
            }
          />
        </div>
        <div className="employee-modal__actions">
          <button type="button" className="primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

export default function TeamDirectoryPage({ onBack }) {
  const [team, setTeam] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const list = await api('/hr/employees');
      setTeam(list);
    } catch (e) {
      setTeam([]);
      setError(e.message || 'Could not load team');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const staff = team.filter((r) => isWorkforceStaff(r.role)).length;
    const management = team.filter((r) => isPrivileged(r.role)).length;
    return { total: team.length, staff, management };
  }, [team]);

  const sortedTeam = useMemo(() => {
    return [...team].sort((a, b) => {
      const ra = isPrivileged(a.role) ? 1 : 0;
      const rb = isPrivileged(b.role) ? 1 : 0;
      if (ra !== rb) return ra - rb;
      return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
    });
  }, [team]);

  const filteredTeam = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sortedTeam;
    return sortedTeam.filter((row) => {
      const name = (row.name || '').toLowerCase();
      const email = (row.email || '').toLowerCase();
      const dept = (row.department || '').toLowerCase();
      return name.includes(q) || email.includes(q) || dept.includes(q);
    });
  }, [sortedTeam, query]);

  return (
    <div className="admin-page team-directory-page">
      <header className="page-header">
        <p className="page-header__kicker">Admin</p>
        <h1 className="page-header__title">Team directory</h1>
        <p className="page-header__desc">Search and view employee profiles, roles, and payroll details.</p>
      </header>

      <section className="team-directory-stats" aria-label="Directory summary">
        <article className="team-directory-stat">
          <span className="team-directory-stat__value">{loading ? '—' : stats.total}</span>
          <span className="team-directory-stat__label">Total</span>
        </article>
        <article className="team-directory-stat team-directory-stat--employees">
          <span className="team-directory-stat__value">{loading ? '—' : stats.staff}</span>
          <span className="team-directory-stat__label">Line staff</span>
        </article>
        <article className="team-directory-stat team-directory-stat--admins">
          <span className="team-directory-stat__value">{loading ? '—' : stats.management}</span>
          <span className="team-directory-stat__label">Management</span>
        </article>
      </section>

      <div className="card card--admin team-directory-card">
        <div className="team-directory-toolbar">
          <div className="team-directory-search field-group" style={{ marginBottom: 0, flex: 1, minWidth: 0 }}>
            <label className="field" htmlFor="team-dir-search">
              Search
            </label>
            <input
              id="team-dir-search"
              type="search"
              className="team-directory-search__input"
              placeholder="Search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </div>
          <button type="button" className="btn btn-secondary team-directory-refresh" onClick={load} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {error ? <div className="alert error team-directory-alert">{error}</div> : null}

        {loading && !error ? (
          <p className="team-directory-placeholder muted">Loading directory…</p>
        ) : null}

        {!loading && team.length === 0 && !error ? (
          <div className="team-directory-empty">
            <p className="team-directory-empty__title">No team members yet</p>
          </div>
        ) : null}

        {!loading && team.length > 0 && filteredTeam.length === 0 ? (
          <p className="team-directory-placeholder muted">No matches.</p>
        ) : null}

        {!loading && filteredTeam.length > 0 ? (
          <ul className="team-directory-list" role="list">
            {filteredTeam.map((row) => (
              <li key={row._id}>
                <button
                  type="button"
                  className="team-directory-row"
                  onClick={() => setSelected(row)}
                  aria-label={`Open profile for ${row.name}`}
                >
                  <span className="team-avatar" aria-hidden>
                    {getInitials(row.name)}
                  </span>
                  <span className="team-directory-row__main">
                    <span className="team-directory-row__name">{row.name}</span>
                    <span className="team-directory-row__email muted">{row.email}</span>
                    {row.department ? (
                      <span className="team-directory-row__dept muted">{row.department}</span>
                    ) : null}
                  </span>
                  <span className="team-directory-row__meta">
                    <span className={`role-pill role-pill--${rolePillKind(row.role)}`}>{row.role}</span>
                    <span className="team-directory-row__joined muted">Joined {fmtJoin(row.joiningDate)}</span>
                  </span>
                  <span className="team-directory-row__chevron" aria-hidden>
                    →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <footer className="page-footer">
        <button type="button" className="btn btn-outline" onClick={onBack}>
          Back to dashboard
        </button>
      </footer>

      {selected ? <EmployeeDetailModal employee={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}
