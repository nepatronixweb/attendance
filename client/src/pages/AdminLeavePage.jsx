import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import PageLayout from '../components/PageLayout.jsx';

function statusBadgeClass(s) {
  if (s === 'approved' || s === 'accepted') return 'present';
  if (s === 'rejected') return 'absent';
  return 'pending';
}

export default function AdminLeavePage({ onBack }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await api('/hr/leave/all');
      setRows(list);
    } catch (e) {
      setRows([]);
      setError(e.message || 'Could not load leave requests');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(id, status) {
    setBusyId(id);
    setError('');
    try {
      await api(`/hr/leave/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (e) {
      setError(e.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PageLayout
      className="admin-page"
      kicker="Admin"
      title="Leave applications"
      description="Review pending requests and update approval status."
      footer={
        <button type="button" className="btn btn-outline" onClick={onBack}>
          Back to dashboard
        </button>
      }
    >
      <div className="card card--admin">
        <div className="admin-section__head">
          <div className="admin-section__titles">
            <h2 className="admin-section__title">All requests</h2>
            <p className="admin-section__subtitle">Sorted by most recent submissions.</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={load}>
            Refresh list
          </button>
        </div>
        <div className="admin-section__body">
        {error ? <div className="alert error">{error}</div> : null}
        {rows.length === 0 && !error ? (
          <p className="muted">No leave requests yet.</p>
        ) : (
          <ul className="leave-admin-list">
            {rows.map((row) => {
              const emp = row.employeeId;
              const name = emp?.name || '—';
              const email = emp?.email || '';
              const pending = row.status === 'pending';
              return (
                <li key={row._id} className="leave-admin-card">
                  <div className="leave-admin-card__top">
                    <div>
                      <strong>{name}</strong>
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {email}
                      </div>
                    </div>
                    <span className={`badge ${statusBadgeClass(row.status)}`}>{row.status}</span>
                  </div>
                  <p className="leave-admin-card__meta muted" style={{ fontSize: '0.85rem' }}>
                    Date: <strong className="mono">{row.dateKey}</strong>
                  </p>
                  <p className="leave-admin-card__reason">{row.reason}</p>
                  {pending ? (
                    <div className="leave-admin-actions">
                      <button
                        type="button"
                        className="primary"
                        disabled={busyId === row._id}
                        onClick={() => setStatus(row._id, 'approved')}
                      >
                        Approved
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busyId === row._id}
                        onClick={() => setStatus(row._id, 'accepted')}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        disabled={busyId === row._id}
                        onClick={() => setStatus(row._id, 'rejected')}
                      >
                        Rejected
                      </button>
                    </div>
                  ) : row.reviewedBy?.name ? (
                    <p className="muted" style={{ fontSize: '0.78rem', marginTop: '0.5rem' }}>
                      Reviewed by {row.reviewedBy.name}
                      {row.reviewedAt ? ` · ${new Date(row.reviewedAt).toLocaleString()}` : ''}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </div>
    </PageLayout>
  );
}
