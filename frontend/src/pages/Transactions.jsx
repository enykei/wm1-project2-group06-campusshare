import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchTransactions } from '../api/transactions';
import TransactionSummary from '../components/TransactionSummary';

export default function Transactions() {
  const { activeUser } = useUser();
  const [params, setParams] = useSearchParams();
  const provider = activeUser.roles.includes('provider');
  const role = provider && params.get('role') === 'provider' ? 'provider' : 'consumer';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  return (
    <main className="transactions">
      <h1>Transactions</h1>
      <nav>
        <button aria-pressed={role === 'consumer'} onClick={() => setParams({ role: 'consumer' })}>Outgoing</button>
        {provider && <button aria-pressed={role === 'provider'} onClick={() => setParams({ role: 'provider' })}>Incoming</button>}
      </nav>
      <RequestList key={[activeUser.id, role, page].join(':')} userId={activeUser.id}
        role={role} page={page} changePage={next => setParams({ role, page: String(next) })} />
    </main>
  );
}

function RequestList({ userId, role, page, changePage }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchTransactions(userId, role, page)
      .then(data => { if (!cancelled) setResult(data); })
      .catch(error => { if (!cancelled) setResult({ error: error.message }); });
    return () => { cancelled = true; };
  }, [userId, role, page, attempt]);
  if (!result) return <p role="status">Loading transactions…</p>;
  if (result.error) return (
    <div role="alert">{result.error} <button onClick={() => { setResult(null); setAttempt(attempt + 1); }}>Retry</button></div>
  );
  return (
    <>
      {!result.data.length && <p>No requests to show.</p>}
      {result.data.map(transaction => (
        <article key={transaction.id}>
          <TransactionSummary transaction={transaction} />
          <Link to={'/transactions/' + transaction.id} state={{ role, page }}>View details</Link>
        </article>
      ))}
      {(page > 1 || result.pagination.hasNextPage) && <nav>
        <button disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</button>
        Page {page}
        <button disabled={!result.pagination.hasNextPage} onClick={() => changePage(page + 1)}>Next</button>
      </nav>}
    </>
  );
}
