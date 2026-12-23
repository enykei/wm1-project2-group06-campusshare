import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchProviderListings, updateListing, archiveListing } from '../api/listings';

const STATUS_TABS = ['all', 'active', 'inactive', 'archived'];

export default function ProviderListings() {
  const { activeUser } = useUser();
  const [result, setResult] = useState({ key: null, listings: [], error: null });
  const [reloadCount, setReloadCount] = useState(0);
  const [tab, setTab] = useState('all');
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const isProvider = Boolean(activeUser?.roles?.includes('provider'));
  const requestKey = isProvider ? `${activeUser.id}:${reloadCount}` : null;

  useEffect(() => {
    if (!requestKey) return undefined;
    let cancelled = false;

    fetchProviderListings(activeUser.id)
      .then((listings) => {
        if (!cancelled) setResult({ key: requestKey, listings, error: null });
      })
      .catch((err) => {
        if (!cancelled) setResult({ key: requestKey, listings: [], error: err.message });
      });

    return () => { cancelled = true; };
  }, [requestKey, activeUser.id]);

  async function changeStatus(listing, nextStatus) {
    if (nextStatus === 'archived' &&
        !window.confirm(`Archive "${listing.title}"? Archived listings cannot be reactivated or edited.`)) {
      return;
    }
    setActionError(null);
    setBusyId(listing.id);
    try {
      if (nextStatus === 'archived') {
        await archiveListing(listing.id, activeUser.id);
      } else {
        await updateListing(listing.id, { status: nextStatus }, activeUser.id);
      }
      setReloadCount((c) => c + 1);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (!isProvider) {
    return (
      <main style={{ padding: 24 }}>
        <p>This account cannot offer resources.</p>
      </main>
    );
  }
  if (result.key === null) return <main style={{ padding: 24 }}><p>Loading your listings...</p></main>;
  if (result.error) return <main style={{ padding: 24 }}><p style={{ color: 'red' }}>Error: {result.error}</p></main>;

  const listings = result.listings;
  const countFor = (t) => (t === 'all' ? listings.length : listings.filter((l) => l.status === t).length);
  const filtered = tab === 'all' ? listings : listings.filter((l) => l.status === tab);

  return (
    <main style={{ padding: 24, maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h1>My Listings</h1>
        <Link to="/provider/listings/new">
          <button type="button">+ New listing</button>
        </Link>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {STATUS_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            style={{ fontWeight: tab === t ? 'bold' : 'normal' }}
          >
            {t[0].toUpperCase() + t.slice(1)} ({countFor(t)})
          </button>
        ))}
      </div>

      {actionError && <p style={{ color: 'red' }}>{actionError}</p>}

      {filtered.length === 0 ? (
        <p>No listings in this tab.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {filtered.map((l) => {
            const busy = busyId === l.id;
            return (
              <li key={l.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <h3 style={{ margin: '0 0 6px' }}>
                      <Link to={`/listings/${l.id}`}>{l.title}</Link>
                    </h3>
                    <div style={{ fontSize: 13, color: '#555' }}>
                      Status: <strong>{l.status}</strong>
                      {' • '}Price: {l.price === 0 ? 'Free' : `${(l.price / 100).toFixed(2)} AZN / ${l.pricingUnit}`}
                      {' • '}Qty: {l.quantity} (available {l.availableQuantity ?? l.quantity})
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    {l.status !== 'archived' && (
                      <Link to={`/provider/listings/${l.id}/edit`}>
                        <button type="button" disabled={busy}>Edit</button>
                      </Link>
                    )}
                    {l.status === 'active' && (
                      <button type="button" disabled={busy} onClick={() => changeStatus(l, 'inactive')}>Deactivate</button>
                    )}
                    {l.status === 'inactive' && (
                      <button type="button" disabled={busy} onClick={() => changeStatus(l, 'active')}>Activate</button>
                    )}
                    {l.status !== 'archived' && (
                      <button type="button" disabled={busy} onClick={() => changeStatus(l, 'archived')}>Archive</button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}