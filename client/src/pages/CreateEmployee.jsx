import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import PageLayout from '../components/PageLayout.jsx';
import { fmtNpr } from '../formatNpr';
import { ROLE_OPTIONS, isPrivileged } from '../roles.js';
import { DEPARTMENT_OPTIONS } from '../departments.js';
import { PERMISSION_OPTIONS, canGrantPermission } from '../permissions.js';

function nepalTdsPreview(gross, ratePercent) {
  const g = Number(gross) || 0;
  const r = Number(ratePercent);
  const rate = Number.isFinite(r) ? r : 1.5;
  const tds = Math.round(((g * rate) / 100) * 100) / 100;
  const net = Math.round((g - tds) * 100) / 100;
  return { rate, tds, net };
}

const selectStyle = {
  width: '100%',
  padding: '0.65rem 0.85rem',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--surface2)',
  color: 'var(--text)',
  fontFamily: 'inherit',
  fontSize: '1rem',
};

export default function CreateEmployee({ onBack, user }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('employee');
  const [department, setDepartment] = useState('MetaTronix');
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [salary, setSalary] = useState('');
  const [tdsRatePercent, setTdsRatePercent] = useState('1.5');
  const [joiningDate, setJoiningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [workDaysPerMonth, setWorkDaysPerMonth] = useState('22');
  const [absenceDeductionPerDay, setAbsenceDeductionPerDay] = useState('');
  const [officeWifiIp, setOfficeWifiIp] = useState('');
  const [officeLat, setOfficeLat] = useState('');
  const [officeLng, setOfficeLng] = useState('');
  const [officeRadiusMeters, setOfficeRadiusMeters] = useState('');
  const [message, setMessage] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isPrivileged(role)) setSelectedPermissions([]);
  }, [role]);

  function resetForm() {
    setName('');
    setEmail('');
    setPassword('');
    setSalary('');
    setTdsRatePercent('1.5');
    setRole('employee');
    setDepartment('MetaTronix');
    setSelectedPermissions([]);
    setJoiningDate(new Date().toISOString().slice(0, 10));
    setWorkDaysPerMonth('22');
    setAbsenceDeductionPerDay('');
    setOfficeWifiIp('');
    setOfficeLat('');
    setOfficeLng('');
    setOfficeRadiusMeters('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage(null);
    setLoading(true);
    try {
      const salaryNum = Number(salary);
      if (Number.isNaN(salaryNum) || salaryNum < 0) {
        throw new Error('Gross salary must be a valid number');
      }
      const tdsRate = Number(tdsRatePercent);
      if (Number.isNaN(tdsRate) || tdsRate < 0 || tdsRate > 100) {
        throw new Error('TDS rate must be between 0 and 100');
      }
      const wd = Number(workDaysPerMonth);
      if (Number.isNaN(wd) || wd < 1) {
        throw new Error('Days to present must be at least 1');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters');
      }
      const body = {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        department,
        ...(!isPrivileged(role) ? { permissions: selectedPermissions } : {}),
        salary: salaryNum,
        tdsRatePercent: tdsRate,
        joiningDate,
        workDaysPerMonth: wd,
        absenceDeductionPerDay:
          absenceDeductionPerDay === '' || absenceDeductionPerDay == null
            ? 0
            : Number(absenceDeductionPerDay),
        officeWifiIp: officeWifiIp.trim(),
        officeLat: officeLat.trim(),
        officeLng: officeLng.trim(),
        officeRadiusMeters: officeRadiusMeters.trim(),
      };
      if (
        body.absenceDeductionPerDay != null &&
        (Number.isNaN(body.absenceDeductionPerDay) || body.absenceDeductionPerDay < 0)
      ) {
        throw new Error('Absence deduction must be empty (auto) or a number ≥ 0');
      }
      await api('/hr/employees', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setMessage(`Employee ${email.trim()} was created. They can sign in with that email and password.`);
      resetForm();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const tdsPreview = useMemo(
    () => nepalTdsPreview(salary, tdsRatePercent),
    [salary, tdsRatePercent]
  );

  return (
    <PageLayout
      kicker="Admin"
      title="Create employee"
      description="Add a new team member with role, payroll, and optional HR permissions."
      footer={
        <button type="button" className="btn btn-outline" onClick={onBack}>
          Back to dashboard
        </button>
      }
    >
      <div className="card">
        {error ? <div className="alert error">{error}</div> : null}
        {message ? <div className="alert success">{message}</div> : null}
        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field" htmlFor="emp-name">
              Name
            </label>
            <input
              id="emp-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="off"
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-email">
              Email
            </label>
            <input
              id="emp-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="off"
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-password">
              Password
            </label>
            <input
              id="emp-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-role">
              Role
            </label>
            <select
              id="emp-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={selectStyle}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-department">
              Department
            </label>
            <select
              id="emp-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              style={selectStyle}
            >
              {DEPARTMENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {!isPrivileged(role) &&
          PERMISSION_OPTIONS.some((opt) => canGrantPermission(user, opt.value)) ? (
            <div className="field-group permission-field">
              <span className="field" id="emp-permissions-label">
                HR access <span className="permission-field__optional">optional</span>
              </span>
              <div className="permission-card" role="group" aria-labelledby="emp-permissions-label">
                <ul className="permission-list">
                  {PERMISSION_OPTIONS.filter((opt) => canGrantPermission(user, opt.value)).map((opt) => (
                    <li key={opt.value}>
                      <label className="permission-row">
                        <input
                          type="checkbox"
                          className="permission-row__input"
                          checked={selectedPermissions.includes(opt.value)}
                          onChange={() =>
                            setSelectedPermissions((prev) =>
                              prev.includes(opt.value) ? prev.filter((x) => x !== opt.value) : [...prev, opt.value]
                            )
                          }
                        />
                        <span className="permission-row__text">{opt.label}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
          <div className="field-group">
            <label className="field" htmlFor="emp-salary">
              Monthly gross salary (NPR)
            </label>
            <input
              id="emp-salary"
              type="number"
              min={0}
              step="0.01"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-tds-rate">
              TDS rate (%)
            </label>
            <input
              id="emp-tds-rate"
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={tdsRatePercent}
              onChange={(e) => setTdsRatePercent(e.target.value)}
              required
            />
          </div>
          <div className="tds-preview card" style={{ marginBottom: '1rem', padding: '1rem' }}>
            <div className="tds-preview__row">
              <span className="muted">TDS ({tdsPreview.rate}%)</span>
              <strong>{fmtNpr(tdsPreview.tds, { zeroAsDash: false })}</strong>
            </div>
            <div className="tds-preview__row tds-preview__row--net">
              <span>Net take-home (NPR)</span>
              <strong>{fmtNpr(tdsPreview.net, { zeroAsDash: false })}</strong>
            </div>
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-work-days">
              Days to present (per month)
            </label>
            <input
              id="emp-work-days"
              type="number"
              min={1}
              step={1}
              value={workDaysPerMonth}
              onChange={(e) => setWorkDaysPerMonth(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-absence-deduction">
              Absence deduction per day (NPR, optional)
            </label>
            <input
              id="emp-absence-deduction"
              type="number"
              min={0}
              step="0.01"
              value={absenceDeductionPerDay}
              onChange={(e) => setAbsenceDeductionPerDay(e.target.value)}
              placeholder=""
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-office-ip">
              Company WiFi / office IP (optional)
            </label>
            <input
              id="emp-office-ip"
              value={officeWifiIp}
              onChange={(e) => setOfficeWifiIp(e.target.value)}
              placeholder=""
              autoComplete="off"
            />
          </div>
          <div className="field-group">
            <label className="field">Office location (optional geo-fence)</label>
            <div style={{ display: 'grid', gap: '0.65rem', gridTemplateColumns: '1fr 1fr' }}>
              <div>
                <label className="field" htmlFor="emp-office-lat" style={{ fontSize: '0.85rem' }}>
                  Latitude
                </label>
                <input
                  id="emp-office-lat"
                  type="text"
                  inputMode="decimal"
                  value={officeLat}
                  onChange={(e) => setOfficeLat(e.target.value)}
                  placeholder=""
                />
              </div>
              <div>
                <label className="field" htmlFor="emp-office-lng" style={{ fontSize: '0.85rem' }}>
                  Longitude
                </label>
                <input
                  id="emp-office-lng"
                  type="text"
                  inputMode="decimal"
                  value={officeLng}
                  onChange={(e) => setOfficeLng(e.target.value)}
                  placeholder=""
                />
              </div>
            </div>
            <div className="field-group" style={{ marginTop: '0.65rem' }}>
              <label className="field" htmlFor="emp-office-radius">
                Radius (meters)
              </label>
              <input
                id="emp-office-radius"
                type="number"
                min={1}
                step={1}
                value={officeRadiusMeters}
                onChange={(e) => setOfficeRadiusMeters(e.target.value)}
                placeholder=""
              />
            </div>
          </div>
          <div className="field-group">
            <label className="field" htmlFor="emp-join">
              Joining date
            </label>
            <input
              id="emp-join"
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              required
            />
          </div>
          <div className="actions">
            <button type="submit" className="primary" disabled={loading}>
              {loading ? 'Creating…' : 'Create employee'}
            </button>
          </div>
        </form>
      </div>
    </PageLayout>
  );
}
