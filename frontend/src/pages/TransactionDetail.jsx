import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchTransactionById, updateTransactionStatus } from '../api/transactions';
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
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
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
    <div role="alert">{error} <button onClick={() => { setError(''); setMessage(''); setTransaction(null); setAttempt(attempt + 1); }}>Retry</button></div>
  );
  if (!transaction) return <p role="status">Loading request…</p>;
  const actions = allowedActions(transaction, userId);
  async function changeStatus(status) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await updateTransactionStatus(id, status, userId);
      setTransaction(result.data);
    } catch (err) {
      const prefix = err.status === 409 ? 'Conflict' : err.status === 400 ? 'Invalid request' : 'Update failed';
      const notice = prefix + ': ' + err.message;
      setMessage(notice);
      try {
        const result = await fetchTransactionById(id, userId);
        setTransaction(result.data);
      } catch {
        setError(notice + ' Could not refresh this request.');
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <article>
      {message && <p role="alert">{message}</p>}
      <TransactionSummary transaction={transaction} detailed />
      {transaction.expired && (
  <p>
    {transaction.status === 'pending'
      ? 'Expired: the confirmation window has closed.'
      : 'Expired: the rental period ended before collection.'}
  </p>
)}
{transaction.overdue && <p>Overdue: the return date has passed.</p>}
      {actions.length > 0 && (
        <nav aria-label="Request actions">
          {actions.map(([label, status]) => (
            <button key={status} disabled={busy} onClick={() => changeStatus(status)}>{label}</button>
          ))}
        </nav>
      )}
      {busy && <p role="status">Updating request…</p>}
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

function allowedActions(transaction, userId) {
  const { providerId, consumerId, status, expired, requestDetails } = transaction;
  const provider = providerId === userId;
  if (!provider && consumerId !== userId) return [];
  if (status === 'pending') {
    if (!provider) return [['Withdraw', 'withdrawn']];
    return expired ? [['Reject', 'rejected']] : [['Confirm', 'confirmed'], ['Reject', 'rejected']];
  }
  if (status === 'confirmed') {
    const actions = [['Cancel', 'cancelled']];
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Baku' }).format(new Date());
    if (provider && !expired && today >= requestDetails.startDate && today <= requestDetails.endDate) {
      actions.unshift(['Start collection', 'in_progress']);
    }
    return actions;
  }
  if (status === 'in_progress' && provider) return [['Complete return', 'completed']];
  return [];
}
