import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchTransactionById } from '../api/transactions';
import TransactionSummary from '../components/TransactionSummary';

export default function TransactionDetail() {
  const { id } = useParams();
  const { activeUser } = useUser();
  const { state } = useLocation();
  const query = new URLSearchParams({ role: state?.role ?? 'consumer', page: state?.page ?? 1 });
  return (
    <main className="transactions">
      <Link to={'/transactions?' + query}>← Transactions</Link>
      <h1>Request details</h1>
      <Request key={activeUser.id + ':' + id} id={id} userId={activeUser.id} />
    </main>
  );
}

function Request({ id, userId }) {
  const { users } = useUser();
  const [transaction, setTransaction] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchTransactionById(id, userId)
      .then(result => { if (!cancelled) setTransaction(result.data); })
      .catch(err => { if (!cancelled) setError(err.status === 403 ? 'Only participants can view this request.' : err.message); });
    return () => { cancelled = true; };
  }, [id, userId, attempt]);
  if (error) return (
    <div role="alert">{error} <button onClick={() => { setError(''); setAttempt(attempt + 1); }}>Retry</button></div>
  );
  if (!transaction) return <p role="status">Loading request…</p>;
  return (
    <article>
      <TransactionSummary transaction={transaction} detailed />
      <h2>Status history</h2>
      <ol>
        {transaction.statusHistory.map((entry, index) => (
          <li key={index}>
            <strong>{entry.status.replaceAll('_', ' ')}</strong> · {new Date(entry.changedAt).toLocaleString()}
            <p>{users.find(user => user.id === entry.changedBy)?.name ?? entry.changedBy}
              {entry.reason && ' · ' + entry.reason}</p>
          </li>
        ))}
      </ol>
    </article>
  );
}
