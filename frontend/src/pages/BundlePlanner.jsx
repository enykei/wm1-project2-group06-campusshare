import { useEffect, useState } from 'react';
import { useUser } from '../context/UserContext';
import {
  fetchListings,
  fetchListingAvailability,
  checkListingAvailability,
} from '../api/listings';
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
  const requestKey = ready ? [startDate, endDate, ...selectedIds].join('|') : '';
  const checking = ready && checked.key !== requestKey;

  useEffect(() => {
    if (!requestKey) return;
    const [start, end, ...ids] = requestKey.split('|');
    let cancelled = false;
    Promise.all(ids.map(async (id) => [id, await checkResource(id, start, end)]))
      .then((entries) => {
        if (!cancelled) setChecked({ key: requestKey, byId: Object.fromEntries(entries) });
      });
    return () => { cancelled = true; };
  }, [requestKey]);

  const selected = listings.filter((l) => selectedIds.includes(l.id));
  const total = selected.reduce((sum, l) => sum + (l.price ?? 0) * days, 0);

  function toggleSelect(id) {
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
      <p>Select resources, choose a common rental period and check availability.</p>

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
    </main>
  );
}