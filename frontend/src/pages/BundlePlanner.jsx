import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import {
  fetchListings,
  fetchListingAvailability,
  checkListingAvailability,
} from '../api/listings';
import { createTransaction } from '../api/transactions';
import { rentalDays, formatAzn } from '../utils/pricing';

async function fetchActiveListings() {
  const all = [];
  for (let page = 1; ; page++) {
    const res = await fetchListings({ status: 'active', page, limit: 100 });
    all.push(...res.data);
    if (!res.pagination?.hasNextPage) return all;
  }
}

async function checkResource(id, startDate, endDate) {
  try {
    const [periodsRes, checkRes] = await Promise.all([
      fetchListingAvailability(id),
      checkListingAvailability(id, { quantity: 1, startDate, endDate }),
    ]);
    const periods = periodsRes?.data ?? periodsRes;
    const period = periods.find(
      (p) => p.status === 'active' && !p.expired && p.startDate <= startDate && p.endDate >= endDate
    );
    return { ...(checkRes?.data ?? checkRes), period };
  } catch (err) {
    return { available: false, reason: err.message };
  }
}

export default function BundlePlanner() {
  const { activeUser } = useUser();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [checked, setChecked] = useState({ key: '', byId: {} });
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchActiveListings()
      .then((list) => { if (!cancelled) setListings(list); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const days = rentalDays(startDate, endDate);
  const ready = days > 0 && selectedIds.length > 0;
  const requestKey = ready ? [refresh, startDate, endDate, ...selectedIds].join('|') : '';
  const checking = ready && checked.key !== requestKey;

  useEffect(() => {
    if (!requestKey) return;
    const [, start, end, ...ids] = requestKey.split('|');
    let cancelled = false;
    Promise.all(ids.map(async (id) => [id, await checkResource(id, start, end)]))
      .then((entries) => {
        if (!cancelled) setChecked({ key: requestKey, byId: Object.fromEntries(entries) });
      });
    return () => { cancelled = true; };
  }, [requestKey]);

  const selected = listings.filter((l) => selectedIds.includes(l.id));
  const total = selected.reduce((sum, l) => sum + (l.price ?? 0) * days, 0);
  const okCount = results?.filter((r) => r.ok).length ?? 0;

  async function handleSubmitAll() {
    setSubmitting(true);
    setResults(null);
    const outcomes = [];

    // One ordinary request per resource, so one failure does not stop the rest
    for (const listing of selected) {
      const result = checked.byId[listing.id];
      const outcome = { listingId: listing.id, title: listing.title, ok: false };
      if (!result?.available || !result.period) {
        outcome.error = result?.reason ?? 'No matching availability period';
      } else {
        try {
          const created = await createTransaction(
            {
              listingId: listing.id,
              availabilityId: result.period.id,
              quantity: 1,
              requestDetails: { startDate, endDate },
            },
            activeUser.id
          );
          outcome.ok = true;
          outcome.transactionId = (created?.data ?? created).id;
        } catch (err) {
          outcome.error = err.message;
        }
      }
      outcomes.push(outcome);
    }

    setResults(outcomes);
    // Keep only the failed resources selected, so a retry cannot duplicate requests
    setSelectedIds(outcomes.filter((o) => !o.ok).map((o) => o.listingId));
    setRefresh((n) => n + 1);
    setSubmitting(false);

    const items = outcomes
      .filter((o) => o.ok)
      .map(({ listingId, transactionId }) => ({ listingId, transactionId }));
    if (items.length > 0) {
      try {
        localStorage.setItem(
          `campusShare.bundle.${activeUser.id}.${items[0].transactionId}`,
          JSON.stringify({ startDate, endDate, items })
        );
      } catch {
        // Grouping is optional; the requests already exist on the server
      }
    }
  }

  function toggleSelect(id) {
    setResults(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function statusText(id) {
    if (!ready) return 'Choose valid dates';
    if (checking) return 'Checking...';
    const result = checked.byId[id];
    return result?.available
      ? `Available (${result.availableQuantity})`
      : `Unavailable: ${result?.reason ?? 'conflict'}`;
  }

  if (loading) return <main style={{ padding: 24 }}><p>Loading resources...</p></main>;
  if (error) return <main style={{ padding: 24 }}><p style={{ color: 'red' }}>Error: {error}</p></main>;

  return (
    <main style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <h1>Resource Bundle Planner</h1>
      <p>Select resources, choose a common rental period, check availability and submit separate requests.</p>

      <fieldset disabled={submitting} style={{ border: 0, padding: 0 }}>
      <section>
        <h2>1. Common rental period</h2>
        <label>
          Start date{' '}
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>{' '}
        <label>
          End date{' '}
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        <p><strong>Rental days:</strong> {days}</p>
      </section>

      <section>
        <h2>2. Select resources</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
          {listings.map((l) => {
            const isOwn = l.providerId === activeUser.id;
            return (
              <label key={l.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, opacity: isOwn ? 0.6 : 1 }}>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(l.id)}
                  disabled={isOwn}
                  onChange={() => toggleSelect(l.id)}
                />{' '}
                <strong>{l.title}</strong>
                <div>{l.price ? `${formatAzn(l.price)} / day` : 'Free'}</div>
                {isOwn && <div>Your own listing (cannot select)</div>}
              </label>
            );
          })}
        </div>
      </section>

      <section>
        <h2>3. Selected resources</h2>
        {selected.length === 0 ? (
          <p>No resources selected yet.</p>
        ) : (
          <>
            <ul>
              {selected.map((l) => (
                <li key={l.id}>
                  <strong>{l.title}</strong>: {formatAzn((l.price ?? 0) * days)} · {statusText(l.id)}{' '}
                  <button type="button" onClick={() => toggleSelect(l.id)}>Remove</button>
                </li>
              ))}
            </ul>
            <p><strong>Combined total:</strong> {formatAzn(total)}</p>
          </>
        )}
      </section>
      </fieldset>

      <section>
        <h2>4. Submit bundle</h2>
        <button type="button" disabled={!ready || checking || submitting} onClick={handleSubmitAll}>
          {submitting ? 'Submitting...' : 'Submit requests'}
        </button>

        {results && (
          <>
            <p><strong>{okCount} succeeded, {results.length - okCount} failed.</strong></p>
            <ul>
              {results.map((r) => (
                <li key={r.listingId} style={{ color: r.ok ? 'green' : 'red' }}>
                  {r.title}:{' '}
                  {r.ok
                    ? <>Created <Link to={`/transactions/${r.transactionId}`}>{r.transactionId}</Link></>
                    : <>Failed: {r.error}</>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}