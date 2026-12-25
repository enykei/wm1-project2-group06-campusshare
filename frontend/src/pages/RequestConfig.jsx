import { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import {
  fetchListingById,
  fetchListingAvailability,
  checkListingAvailability,
} from '../api/listings';
import { createTransaction } from '../api/transactions';
import { rentalDays, formatAzn } from '../utils/pricing';

function friendlyReason(reason, requested, available) {
  switch (reason) {
    case 'AVAILABILITY_EXPIRED':
      return 'The start date is in the past or this availability period has expired.';
    case 'AVAILABILITY_INACTIVE':
      return 'No active availability period covers these dates.';
    case 'LISTING_INACTIVE':
      return 'This listing is not accepting requests.';
    case 'MAX_RENTAL_DAYS':
      return 'Exceeds maximum rental duration.';
    case 'OUTSIDE_AVAILABILITY':
      return 'Selected dates are outside the allowed availability period.';
    case 'INSUFFICIENT_CAPACITY':
      return `Only ${available ?? 0} available for these dates (requested ${requested ?? 0}).`;
    default:
      return `Not available: ${reason ?? 'conflict'} (requested ${requested ?? 0}, available ${available ?? 0}).`;
  }
}

export default function RequestConfig() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeUser } = useUser();

  const [listing, setListing] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      fetchListingById(id),
      fetchListingAvailability(id),
    ])
      .then(([listingRes, availRes]) => {
        if (cancelled) return;
        setListing(listingRes?.data ?? listingRes);
        const list = Array.isArray(availRes) ? availRes : availRes?.data ?? [];
        setPeriods(list);

        const active = list.find((p) => p.status === 'active' && !p.expired);
        if (active) {
          setStartDate(active.startDate);
          setEndDate(active.endDate);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [id]);

  const days = useMemo(() => rentalDays(startDate, endDate), [startDate, endDate]);
  const pricePerDay = listing?.price ?? 0;
  const estimatedTotal = pricePerDay * days * Number(quantity || 0);

  const matchingPeriod = useMemo(() => {
    if (!startDate || !endDate) return null;
    return periods.find(
      (p) =>
        p.status === 'active' &&
        !p.expired &&
        p.startDate <= startDate &&
        p.endDate >= endDate
    );
  }, [periods, startDate, endDate]);

  useEffect(() => {
    if (!listing || !startDate || !endDate || !quantity) {
      setCheck(null);
      return;
    }
    if (startDate > endDate) {
      setCheck({ available: false, reason: 'INVALID_DATES' });
      return;
    }
    let cancelled = false;
    setChecking(true);
    setCheck(null);

    checkListingAvailability(id, { quantity: Number(quantity), startDate, endDate })
      .then((res) => {
        if (cancelled) return;
        const data = res?.data ?? res;
        setCheck(data);
      })
      .catch((err) => {
        if (!cancelled) setCheck({ available: false, reason: err.message });
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => { cancelled = true; };
 }, [id, listing, startDate, endDate, quantity, refresh]);

  if (loading) return <main style={{ padding: 24 }}><p>Loading...</p></main>;
  if (error) return <main style={{ padding: 24 }}><p style={{ color: 'red' }}>Error: {error}</p><Link to={`/listings/${id}`}>Back to listing</Link></main>;
  if (!listing) return <main style={{ padding: 24 }}><p>Listing not found.</p></main>;

  const isOwnListing = activeUser && String(listing.providerId) === String(activeUser.id);
  const isInactiveOrArchived = listing.status === 'inactive' || listing.status === 'archived';
  const maxDays = listing.attributes?.maxRentalDays ?? null;
let localError = null;
if (startDate && endDate && startDate > endDate) localError = 'End date must be on or after start date.';
else if (startDate && endDate && maxDays && days > maxDays) localError = `Maximum rental duration is ${maxDays} days.`;
else if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) localError = 'Quantity must be a whole number, at least 1.';
else if (Number(quantity) > listing.quantity) localError = `Quantity cannot exceed ${listing.quantity}.`;
else if (startDate && endDate && !matchingPeriod) localError = 'Selected dates do not fit inside any active availability period.';
  const canSubmit =
    !isOwnListing &&
    !isInactiveOrArchived &&
    !localError &&
    check?.available === true &&
    matchingPeriod &&
    days > 0 &&
    Number(quantity) >= 1 &&
    !submitting;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError(null);
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      const created = await createTransaction(
        {
          listingId: listing.id,
          availabilityId: matchingPeriod.id,
          quantity: Number(quantity),
          requestDetails: { startDate, endDate },
        },
        activeUser.id
      );
      const txn = created?.data ?? created;
      navigate(`/transactions/${txn.id}`);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
      try {
  const latest = await fetchListingAvailability(id);
  setPeriods(latest?.data ?? latest);
} catch {}
setRefresh((n) => n + 1);
    }
  }

  return (
    <main style={{ padding: 24, maxWidth: 760, margin: '0 auto' }}>
      <Link to={`/listings/${listing.id}`}>← Back to listing</Link>
      <h1>Request: {listing.title}</h1>

      {isOwnListing && (
        <p style={{ color: '#b45309' }}>You cannot request your own listing.</p>
      )}
      {isInactiveOrArchived && (
        <p style={{ color: '#b91c1c' }}>This listing is {listing.status} and cannot receive new requests.</p>
      )}

      {periods.length === 0 ? (
        <p>No availability periods defined.</p>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 13, color: '#555' }}>
            Active periods:{' '}
            {periods.filter((p) => p.status === 'active' && !p.expired).map((p) => (
              <span key={p.id} style={{ marginRight: 8 }}>
                {p.startDate} → {p.endDate} (capacity {p.capacity}, available {p.availableQuantity})
              </span>
            ))}
          </div>

          <label>
            Start date
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>

          <label>
            End date
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>

          <label>
            Quantity
            <input
              type="number"
              min="1"
              max={listing.quantity}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>

          <div>
            <strong>Rental days:</strong> {days}
          </div>
          <div>
            <strong>Daily price:</strong>{' '}
            {pricePerDay === 0 ? 'Free' : formatAzn(pricePerDay)}
          </div>
          <div>
            <strong>Estimated total:</strong> {pricePerDay === 0 ? 'Free' : formatAzn(estimatedTotal)}
          </div>

          {checking && <p>Checking availability...</p>}
          {localError && <p style={{ color: 'red' }}>{localError}</p>}
          {!localError && check && !checking && (
           <p style={{ color: check.available ? 'green' : 'red' }}>
             {check.available
               ? `Available (${check.availableQuantity} available)`
               : friendlyReason(check.reason, check.requestedQuantity ?? quantity, check.availableQuantity)}
           </p>
          )}

          <section style={{ padding: 12, border: '1px solid #ddd', borderRadius: 6 }}>
            <h3 style={{ marginTop: 0 }}>Request summary</h3>
            <div>Listing: {listing.title}</div>
            <div>Consumer: {activeUser?.name} ({activeUser?.id})</div>
            <div>Dates: {startDate} → {endDate} ({days} day{days === 1 ? '' : 's'})</div>
            <div>Quantity: {quantity}</div>
            <div>Availability period: {matchingPeriod ? matchingPeriod.id : '—'}</div>
            <div>Estimated total: {pricePerDay === 0 ? 'Free' : formatAzn(estimatedTotal)}</div>
          </section>

          {submitError && <p style={{ color: 'red' }}>Error: {submitError}</p>}

          <button type="submit" disabled={!canSubmit}>
            {submitting ? 'Submitting...' : 'Submit request'}
          </button>
        </form>
      )}
    </main>
  );
}