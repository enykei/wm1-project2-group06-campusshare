import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchAllTransactions } from '../api/transactions';

function StatusBadge({ status, expired, overdue }) {
  return (
    <span style={{ padding: '2px 8px', borderRadius: 12, border: '1px solid #999', fontSize: 12 }}>
      {status}
      {expired ? ' • expired' : ''}
      {overdue ? ' • overdue' : ''}
    </span>
  );
}

export default function Dashboard() {
  const { activeUser } = useUser();
  const [txns, setTxns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [historyStatus, setHistoryStatus] = useState('all');
  const [historySort, setHistorySort] = useState('newest');

  useEffect(() => {
    if (!activeUser) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchAllTransactions(activeUser.id, { role: 'all', sort: 'createdAt' })
      .then((rows) => {
        if (!cancelled) setTxns(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [activeUser?.id]);

  const stats = useMemo(() => {
    const asProvider = txns.filter((t) => t.providerId === activeUser?.id);
    const asConsumer = txns.filter((t) => t.consumerId === activeUser?.id);

    const pendingIncoming = asProvider.filter((t) => t.status === 'pending').length;
    const pendingOutgoing = asConsumer.filter((t) => t.status === 'pending').length;
    const active = txns.filter((t) => ['pending', 'confirmed', 'in_progress'].includes(t.status)).length;
    const completed = txns.filter((t) => t.status === 'completed').length;

    const earnings = asProvider
      .filter((t) => t.status === 'completed')
      .reduce((sum, t) => sum + (t.totalPrice || 0), 0);

    const spent = asConsumer
      .filter((t) => t.status === 'completed')
      .reduce((sum, t) => sum + (t.totalPrice || 0), 0);

    const overdue = txns.filter((t) => t.overdue).length;
    const expired = txns.filter((t) => t.expired).length;

    return { pendingIncoming, pendingOutgoing, active, completed, earnings, spent, overdue, expired };
  }, [txns, activeUser?.id]);

  const activeAndUpcoming = useMemo(
    () => txns.filter((t) => ['pending', 'confirmed', 'in_progress'].includes(t.status)),
    [txns]
  );

  const history = useMemo(
    () => txns.filter((t) => ['completed', 'rejected', 'withdrawn', 'cancelled'].includes(t.status)),
    [txns]
  );

  const filteredHistory = useMemo(() => {
    let rows = history;
    if (historyStatus !== 'all') {
      rows = rows.filter((t) => t.status === historyStatus);
    }
    const sorted = [...rows].sort((a, b) => {
      if (historySort === 'price') return (b.totalPrice || 0) - (a.totalPrice || 0);
      if (historySort === 'title') {
        return (a.listingSnapshot?.title || '').localeCompare(b.listingSnapshot?.title || '');
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    return sorted;
  }, [history, historyStatus, historySort]);

  if (loading) return <main style={{ padding: 24 }}><p>Loading dashboard...</p></main>;
  if (error) return <main style={{ padding: 24 }}><p style={{ color: 'red' }}>Error: {error}</p></main>;

  return (
    <main style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <h1>Dashboard — {activeUser?.name}</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 24 }}>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Pending incoming</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{stats.pendingIncoming}</div>
          <Link to="/transactions">View incoming</Link>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Pending outgoing</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{stats.pendingOutgoing}</div>
          <Link to="/transactions">View outgoing</Link>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Active transactions</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{stats.active}</div>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Completed</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{stats.completed}</div>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Simulated earnings</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{(stats.earnings / 100).toFixed(2)} AZN</div>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Total spent</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{(stats.spent / 100).toFixed(2)} AZN</div>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Overdue</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{stats.overdue}</div>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Expired</div>
          <div style={{ fontSize: 22, fontWeight: 'bold' }}>{stats.expired}</div>
        </div>
      </div>

      <h2>Active & upcoming</h2>
      {activeAndUpcoming.length === 0 ? (
        <p>No active or upcoming transactions.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {activeAndUpcoming.map((t) => (
            <li key={t.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 8 }}>
              <Link to={`/transactions/${t.id}`}>{t.listingSnapshot?.title ?? t.listingId}</Link>{' '}
              <StatusBadge status={t.status} expired={t.expired} overdue={t.overdue} />
              <div style={{ fontSize: 12, color: '#666' }}>
                {t.requestDetails?.startDate} → {t.requestDetails?.endDate} • Qty {t.quantity} • {(t.totalPrice / 100).toFixed(2)} AZN
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2>History</h2>

      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <label>
          Status
          <select value={historyStatus} onChange={(e) => setHistoryStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <label>
          Sort
          <select value={historySort} onChange={(e) => setHistorySort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="price">Price high → low</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </div>

      {filteredHistory.length === 0 ? (
        <p>No historical transactions match.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {filteredHistory.map((t) => (
            <li key={t.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 8 }}>
              <Link to={`/transactions/${t.id}`}>{t.listingSnapshot?.title ?? t.listingId}</Link>{' '}
              <StatusBadge status={t.status} expired={t.expired} overdue={t.overdue} />
              <div style={{ fontSize: 12, color: '#666' }}>
                {t.requestDetails?.startDate} → {t.requestDetails?.endDate} • {(t.totalPrice / 100).toFixed(2)} AZN
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}