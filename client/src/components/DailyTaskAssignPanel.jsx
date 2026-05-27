import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { isWorkforceStaff } from '../roles.js';
import { taskStatusBadgeClass, taskStatusLabel } from '../taskLabels.js';

function localTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const selectStyle = {
  width: '100%',
  padding: '0.55rem 0.75rem',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--surface2)',
  color: 'var(--text)',
  fontFamily: 'inherit',
  fontSize: '0.9rem',
};

function AdminTaskRow({ task, onPatch, busy }) {
  const [timeLocal, setTimeLocal] = useState(task.timeDue || '');

  useEffect(() => {
    setTimeLocal(task.timeDue || '');
  }, [task._id, task.timeDue]);

  return (
    <li>
      <div className="drawer-task-row">
        <div className="drawer-task-body">
          <strong className="drawer-task-title-text">{task.title}</strong>
          <p className="muted" style={{ fontSize: '0.8rem', margin: '0.25rem 0 0' }}>
            {task.employeeId?.name || '—'} · {task.employeeId?.email || '—'}
          </p>
          {task.notes ? <p style={{ fontSize: '0.85rem', margin: '0.35rem 0 0' }}>{task.notes}</p> : null}
        </div>
        <span className={`badge ${taskStatusBadgeClass(task.status)}`}>{taskStatusLabel(task.status)}</span>
        <div className="drawer-task-status">
          <label className="muted" style={{ fontSize: '0.72rem' }}>
            Status
          </label>
          <select
            value={task.status}
            disabled={busy}
            onChange={(e) => onPatch(task._id, { status: e.target.value })}
            aria-label="Task status"
          >
            <option value="accepted">Accepted</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div className="drawer-task-time">
          <label className="muted" style={{ fontSize: '0.72rem' }}>
            Time
          </label>
          <input
            type="time"
            value={timeLocal}
            onChange={(e) => setTimeLocal(e.target.value)}
            disabled={busy}
            aria-label="Due time"
          />
          <button
            type="button"
            className="secondary drawer-task-toggle"
            disabled={busy}
            onClick={() => onPatch(task._id, { timeDue: timeLocal })}
          >
            Save time
          </button>
        </div>
      </div>
    </li>
  );
}

export default function DailyTaskAssignPanel({ active, className = '', hideHeader = false }) {
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [team, setTeam] = useState([]);
  const [teamError, setTeamError] = useState('');

  const [adminTaskDate, setAdminTaskDate] = useState(localTodayKey);
  const [adminTasks, setAdminTasks] = useState([]);
  const [adminTasksError, setAdminTasksError] = useState('');
  const [assignEmployeeId, setAssignEmployeeId] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [assignTimeDue, setAssignTimeDue] = useState('');
  const [assignBusy, setAssignBusy] = useState(false);
  const [patchBusyId, setPatchBusyId] = useState(null);

  const loadTeam = useCallback(async () => {
    setTeamError('');
    try {
      const list = await api('/hr/employees');
      setTeam(list);
    } catch (e) {
      setTeam([]);
      setTeamError(e.message || 'Could not load team');
    }
  }, []);

  const loadAdminTasks = useCallback(async () => {
    setAdminTasksError('');
    try {
      const list = await api(`/hr/tasks?dateKey=${encodeURIComponent(adminTaskDate)}&employeesOnly=1`);
      setAdminTasks(list);
    } catch (e) {
      setAdminTasks([]);
      setAdminTasksError(e.message || 'Could not load assignments');
    }
  }, [adminTaskDate]);

  useEffect(() => {
    if (!active) return;
    loadTeam();
  }, [active, loadTeam]);

  useEffect(() => {
    if (!active) return;
    loadAdminTasks();
  }, [active, loadAdminTasks]);

  const staffOnly = team.filter((r) => isWorkforceStaff(r.role));

  async function assignDailyTask(e) {
    e.preventDefault();
    if (!assignEmployeeId) {
      setAdminTasksError('Choose who to assign the task to.');
      return;
    }
    if (!assignTitle.trim()) {
      setAdminTasksError('Enter a task title.');
      return;
    }
    setAdminTasksError('');
    setAssignBusy(true);
    try {
      await api('/hr/tasks', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: assignEmployeeId,
          dateKey: adminTaskDate,
          title: assignTitle.trim(),
          notes: assignNotes.trim(),
          timeDue: assignTimeDue || '',
        }),
      });
      setAssignTitle('');
      setAssignNotes('');
      setAssignTimeDue('');
      setAssignEmployeeId('');
      await loadAdminTasks();
      setShowAssignForm(false);
    } catch (err) {
      setAdminTasksError(err.message || 'Could not assign task');
    } finally {
      setAssignBusy(false);
    }
  }

  async function patchTask(taskId, body) {
    setAdminTasksError('');
    setPatchBusyId(taskId);
    try {
      await api(`/hr/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      await loadAdminTasks();
    } catch (err) {
      setAdminTasksError(err.message || 'Could not update task');
    } finally {
      setPatchBusyId(null);
    }
  }

  return (
    <div className={`drawer-assign-inner drawer-assign-inner--tasks ${className}`.trim()}>
      {hideHeader ? null : <h3 className="drawer-section-title">Daily tasks</h3>}
      {teamError ? <div className="alert error">{teamError}</div> : null}
      {adminTasksError ? <div className="alert error">{adminTasksError}</div> : null}

      <div className="drawer-task-toolbar">
        <div className="field-group drawer-task-toolbar__date">
          <label className="field" htmlFor="drawer-task-date">
            Date
          </label>
          <input
            id="drawer-task-date"
            type="date"
            value={adminTaskDate}
            onChange={(e) => setAdminTaskDate(e.target.value)}
          />
        </div>
        <div className="drawer-task-toolbar__actions">
          <button type="button" className="btn btn-secondary drawer-task-toolbar__btn" onClick={loadAdminTasks}>
            Refresh list
          </button>
          <button
            type="button"
            className={`drawer-task-toolbar__btn ${showAssignForm ? 'btn btn-secondary' : 'btn btn-ghost'}`}
            onClick={() => setShowAssignForm((v) => !v)}
          >
            {showAssignForm ? 'Hide form' : 'New assignment'}
          </button>
        </div>
      </div>

      {showAssignForm ? (
        <form onSubmit={assignDailyTask} className="drawer-assign-form drawer-assign-form--panel">
          <div className="field-group">
            <label className="field" htmlFor="drawer-task-employee">
              Assign to
            </label>
            <select
              id="drawer-task-employee"
              value={assignEmployeeId}
              onChange={(e) => setAssignEmployeeId(e.target.value)}
              required
              style={selectStyle}
            >
              <option value="">Select person…</option>
              {staffOnly.map((row) => (
                <option key={row._id} value={row._id}>
                  {row.name} ({row.email})
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label className="field" htmlFor="drawer-task-title">
              Task title
            </label>
            <input
              id="drawer-task-title"
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              placeholder=""
              required
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="drawer-task-time-due">
              Time (optional)
            </label>
            <input
              id="drawer-task-time-due"
              type="time"
              value={assignTimeDue}
              onChange={(e) => setAssignTimeDue(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label className="field" htmlFor="drawer-task-notes">
              Notes (optional)
            </label>
            <textarea
              id="drawer-task-notes"
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
              placeholder=""
              rows={2}
            />
          </div>
          <div className="actions drawer-assign-actions">
            <button type="submit" className="primary" disabled={assignBusy}>
              {assignBusy ? 'Assigning…' : 'Assign task'}
            </button>
            <button type="button" className="secondary" onClick={() => setShowAssignForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <h4 className="drawer-assignments-heading">Assignments for {adminTaskDate}</h4>
      {staffOnly.length === 0 ? (
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          No staff.
        </p>
      ) : adminTasks.length === 0 ? (
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          No tasks for this date.
        </p>
      ) : (
        <ul className="task-list drawer-task-list">
          {adminTasks.map((t) => (
            <AdminTaskRow key={t._id} task={t} onPatch={patchTask} busy={patchBusyId === t._id} />
          ))}
        </ul>
      )}
    </div>
  );
}
