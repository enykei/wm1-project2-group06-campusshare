import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchTransactions } from '../api/transactions';

function StatusBadge({ status, expired, overdue }) {
  return (
    <span style={{ padding: '2px 8px', borderRadius: 12, border: '1px solid #999', fontSize: 12 }}>
      {status}
      {expired ? ' • expired' : ''}
      {overdue ? ' • overdue' : ''}
    </span>
  );
}

export default function Transactions() {
  const { activeUser } = useUser();
  const [tab, setTab] = useState('outgoing');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!activeUser) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    const role = tab === 'incoming' ? 'provider' : 'consumer';
    fetchTransactions(activeUser.id, { role, page: 1, limit: 20 })
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res) ? res : res?.data ?? [];
        setItems(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [activeUser?.id, tab]);

  return (
    <main style={{ padding: 24, maxWidth: 1000, margin: '0 auto' }}>
      <h1>Transactions</h1>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => setTab('outgoing')}
          style={{ fontWeight: tab === 'outgoing' ? 'bold' : 'normal' }}
        >
          Outgoing
        </button>
        <button
          type="button"
          onClick={() => setTab('incoming')}
          style={{ fontWeight: tab === 'incoming' ? 'bold' : 'normal' }}
        >
          Incoming
        </button>
      </div>

      {loading && <p>Loading transactions...</p>}
      {error && (
        <p style={{ color: 'red' }}>
          {error}{' '}
          <button type="button" onClick={() => setTab((t) => t)}>Retry</button>
        </p>
      )}
      {!loading && !error && items.length === 0 && <p>No transactions in this view.</p>}

      {!loading && !error && items.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {items.map((t) => (
            <li key={t.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px' }}>
                    <Link to={`/transactions/${t.id}`}>
                      {t.listingSnapshot?.title ?? t.listingId}
                    </Link>
                  </h3>
                  <div style={{ fontSize: 13, color: '#555' }}>
                    {t.requestDetails?.startDate} → {t.requestDetails?.endDate} • Qty {t.quantity} • Total {(t.totalPrice / 100).toFixed(2)} AZN
                  </div>
                  <div style={{ fontSize: 12, color: '#777' }}>
                    {tab === 'incoming' ? `Consumer: ${t.consumerId}` : `Provider: ${t.providerId}`}
                  </div>
                </div>
                <StatusBadge status={t.status} expired={t.expired} overdue={t.overdue} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}