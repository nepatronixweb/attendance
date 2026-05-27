import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import PageLayout from '../components/PageLayout.jsx';

function statusBadgeClass(s) {
  if (s === 'approved' || s === 'accepted') return 'present';
  if (s === 'rejected') return 'absent';
  return 'pending';
}

export default function Leave({ onBack }) {
  const [tab, setTab] = useState('form');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mine, setMine] = useState([]);
  const [mineError, setMineError] = useState('');

  const loadMine = useCallback(async () => {
    setMineError('');
    try {
      const list = await api('/hr/leave/mine');
      setMine(list);
    } catch (e) {
      setMine([]);
      setMineError(e.message || 'Could not load your applications');
    }
  }, []);

  useEffect(() => {
    if (tab === 'applications') loadMine();
  }, [tab, loadMine]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage(null);
    setLoading(true);
    try {
      const res = await api('/hr/leave', {
        method: 'POST',
        body: JSON.stringify({ date, reason }),
      });
      setMessage(res.message || 'Request submitted.');
      setReason('');
      await loadMine();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageLayout
      kicker="Employee"
      title="Leave"
      description="Submit a leave request or review your past applications."
      footer={
        <button type="button" className="btn btn-outline" onClick={onBack}>
          Back to dashboard
        </button>
      }
    >
      <div className="card">
        <div className="leave-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'form'}
            className={`leave-tab ${tab === 'form' ? 'leave-tab--active' : ''}`}
            onClick={() => setTab('form')}
          >
            New request
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'applications'}
            className={`leave-tab ${tab === 'applications' ? 'leave-tab--active' : ''}`}
            onClick={() => setTab('applications')}
          >
            My applications
          </button>
        </div>

        {tab === 'form' ? (
          <>
            {error ? <div className="alert error">{error}</div> : null}
            {message ? <div className="alert success">{message}</div> : null}
            <form onSubmit={handleSubmit}>
              <div className="field-group">
                <label className="field" htmlFor="leave-date">
                  Date
                </label>
                <input id="leave-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div className="field-group">
                <label className="field" htmlFor="leave-reason">
                  Reason
                </label>
                <textarea
                  id="leave-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Brief reason for leave"
                  required
                />
              </div>
              <div className="actions">
                <button type="submit" className="primary" disabled={loading}>
                  {loading ? 'Sending…' : 'Submit request'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            {mineError ? <div className="alert error">{mineError}</div> : null}
            <div className="actions actions--toolbar">
              <button type="button" className="btn btn-secondary" onClick={loadMine}>
                Refresh
              </button>
            </div>
            {mine.length === 0 && !mineError ? (
              <p className="muted admin-empty">You have not submitted any leave requests yet.</p>
            ) : (
              <ul className="leave-mine-list">
                {mine.map((row) => (
                  <li key={row._id} className="leave-mine-row">
                    <div className="leave-mine-row__main">
                      <span className="mono">{row.dateKey}</span>
                      <span className={`badge ${statusBadgeClass(row.status)}`}>{row.status}</span>
                    </div>
                    <p className="leave-mine-row__reason muted">{row.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </PageLayout>
  );
}
