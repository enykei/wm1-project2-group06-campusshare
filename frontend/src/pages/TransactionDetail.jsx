import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { createConversation } from '../api/messaging';
import { useUser } from '../context/UserContext';
import { fetchTransactionById, updateTransactionStatus } from '../api/transactions';
import { fetchReviewsByTransaction, createReview, updateReview } from '../api/reviews';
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
  const navigate = useNavigate();
  const [chatError, setChatError] = useState('');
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
  async function messageCounterparty() {
    setChatError('');
    const { consumerId, providerId, listingId } = transaction;
    try {
      const { data } = await createConversation(
        { participantId: consumerId === userId ? providerId : consumerId, listingId, transactionId: id },
        userId,
      );
      navigate(`/messages/${data.id}`);
    } catch (err) {
      setChatError(err.message);
    }
  }
  return (
    <article>
      {message && <p role="alert">{message}</p>}
      <TransactionSummary transaction={transaction} detailed />
      <button type="button" onClick={messageCounterparty}>Message counterparty</button>
      {chatError && <p role="alert">{chatError}</p>}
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
      {transaction.status === 'completed' && transaction.consumerId === userId && (
        <Review transaction={transaction} userId={userId} />
      )}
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

function Review({ transaction, userId }) {
  const [review, setReview] = useState(undefined);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const transactionId = transaction.id;

  useEffect(() => {
    let cancelled = false;
    fetchReviewsByTransaction(transactionId, userId)
      .then(({ data }) => {
        if (!cancelled) setReview(data.find(item => item.transactionId === transactionId) ?? null);
      })
      .catch(err => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [transactionId, userId, attempt]);

  function reload() {
    setReview(undefined);
    setEditing(false);
    setError('');
    setAttempt(value => value + 1);
  }

  function edit() {
    setRating(String(review.rating));
    setComment(review.comment ?? '');
    setMessage('');
    setEditing(true);
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const score = Number(rating);
    setMessage('');
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      setError('Select a rating from 1 to 5.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const fields = { rating: score, comment: comment.trim() };
      const result = review
        ? await updateReview(review.id, fields, userId)
        : await createReview({ transactionId, ...fields }, userId);
      setReview(result.data);
      setEditing(false);
      setMessage(review ? 'Review updated.' : 'Review submitted.');
    } catch (err) {
      if (err.status === 409) {
        setMessage(err.message);
        reload();
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  }

  if (review === undefined) {
    return error ? <p role="alert">{error} <button onClick={reload}>Retry</button></p>
      : <p role="status">Loading review…</p>;
  }
  if (review && review.authorId !== userId) return <p>This request already has a review.</p>;
  return (
    <section>
      <h2>Your review</h2>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {review && !editing ? (
        <>
          <p><strong>{review.rating}/5</strong> {review.comment}</p>
          <button type="button" onClick={edit}>Edit review</button>
        </>
      ) : (
        <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
          <label>Rating{' '}
            <select required disabled={saving} value={rating} onChange={e => setRating(e.target.value)}>
              <option value="">Select a rating</option>
              {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}/5</option>)}
            </select>
          </label>
          <label>Comment (optional)
            <textarea rows={4} maxLength={2000} value={comment} disabled={saving}
              style={{ width: '100%', boxSizing: 'border-box', display: 'block', padding: 10, font: 'inherit' }}
              onChange={e => setComment(e.target.value)} />
          </label>
          <div>
            <button disabled={saving}>{saving ? 'Saving…' : review ? 'Save changes' : 'Submit review'}</button>
            {editing && <button type="button" disabled={saving}
              onClick={() => { setEditing(false); setError(''); }}>Cancel</button>}
          </div>
        </form>
      )}
      <p><Link to={'/listings/' + transaction.listingId}>View listing and ratings</Link></p>
    </section>
  );
}