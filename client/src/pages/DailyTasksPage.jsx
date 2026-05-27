import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { hasPermission } from '../permissions.js';
import DailyTaskAssignPanel from '../components/DailyTaskAssignPanel.jsx';
import TaskReportPanel from '../components/TaskReportPanel.jsx';
import PageLayout from '../components/PageLayout.jsx';
import { taskStatusBadgeClass, taskStatusLabel } from '../taskLabels.js';

function localTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function DailyTasksPage({ user }) {
  const [myTaskDate, setMyTaskDate] = useState(localTodayKey);
  const [myTasks, setMyTasks] = useState([]);
  const [tasksError, setTasksError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const isAdmin = hasPermission(user, 'tasks.assign');

  const loadMyTasks = useCallback(async () => {
    setTasksError('');
    try {
      const list = await api(`/hr/tasks/me?dateKey=${encodeURIComponent(myTaskDate)}`);
      setMyTasks(list);
    } catch (e) {
      setMyTasks([]);
      setTasksError(e.message || 'Could not load tasks');
    }
  }, [myTaskDate]);

  useEffect(() => {
    loadMyTasks();
  }, [loadMyTasks]);

  async function patchTask(taskId, body) {
    setTasksError('');
    setBusyId(taskId);
    try {
      await api(`/hr/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      await loadMyTasks();
    } catch (err) {
      setTasksError(err.message || 'Could not update task');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PageLayout
      kicker={isAdmin ? 'Admin' : 'Employee'}
      title={isAdmin ? 'Tasks' : 'Daily tasks'}
      description={
        isAdmin
          ? 'Assign work, review reports, and track your own assignments.'
          : 'View and update tasks assigned to you for each day.'
      }
    >
      {isAdmin ? (
        <div className="card">
          <h2 className="card-title">Assign tasks</h2>
          <p className="card-desc">Create and manage daily assignments for your team.</p>
          <DailyTaskAssignPanel active />
        </div>
      ) : null}

      {isAdmin ? <TaskReportPanel /> : null}

      <div className="card">
        <h2 className="card-title">My daily tasks</h2>
        <p className="card-desc">Tasks assigned to you for the selected date.</p>
        {tasksError ? <div className="alert error">{tasksError}</div> : null}
        <div className="field-group field-group--compact">
          <label className="field" htmlFor="task-date-me">
            Date
          </label>
          <input
            id="task-date-me"
            type="date"
            value={myTaskDate}
            onChange={(e) => setMyTaskDate(e.target.value)}
          />
        </div>
        <div className="actions actions--toolbar">
          <button type="button" className="btn btn-secondary" onClick={loadMyTasks}>
            Refresh tasks
          </button>
        </div>
        {myTasks.length === 0 ? (
          <p className="muted admin-empty">No tasks for this date.</p>
        ) : (
          <ul className="task-list">
            {myTasks.map((t) => (
              <li key={t._id} className="task-list-item">
                <div className="task-list-item__body">
                  <h4>{t.title}</h4>
                  {t.timeDue?.trim() ? (
                    <p className="task-list-item__meta muted">
                      Due: <strong>{t.timeDue}</strong>
                    </p>
                  ) : null}
                  {t.notes ? <p className="task-list-item__notes">{t.notes}</p> : null}
                </div>
                <div className="task-list-item__aside">
                  <span className={`badge ${taskStatusBadgeClass(t.status)}`}>
                    {taskStatusLabel(t.status)}
                  </span>
                  <div className="actions actions--inline">
                    {t.status === 'accepted' ? (
                      <button
                        type="button"
                        className="secondary"
                        disabled={busyId === t._id}
                        onClick={() => patchTask(t._id, { status: 'ongoing' })}
                      >
                        Start
                      </button>
                    ) : null}
                    {t.status === 'ongoing' ? (
                      <>
                        <button
                          type="button"
                          className="primary"
                          disabled={busyId === t._id}
                          onClick={() => patchTask(t._id, { status: 'completed' })}
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          disabled={busyId === t._id}
                          onClick={() => patchTask(t._id, { status: 'accepted' })}
                        >
                          Back to accepted
                        </button>
                      </>
                    ) : null}
                    {t.status === 'completed' ? (
                      <button
                        type="button"
                        className="secondary"
                        disabled={busyId === t._id}
                        onClick={() => patchTask(t._id, { status: 'ongoing' })}
                      >
                        Reopen
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageLayout>
  );
}
