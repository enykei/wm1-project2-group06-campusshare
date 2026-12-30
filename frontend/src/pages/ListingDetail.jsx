import FavouriteButton from '../components/FavouriteButton';
import { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { createConversation } from '../api/messaging';
import { fetchListingById, fetchCategories, fetchListingAvailability } from '../api/listings';
import { fetchReviewsByListing } from '../api/reviews';
import { useUser } from '../context/UserContext';

export default function ListingDetail() {
  const { id } = useParams();
  const { activeUser } = useUser();
  const navigate = useNavigate();
  const [startingChat, setStartingChat] = useState(false);
  const [chatError, setChatError] = useState('');

  const [listing, setListing] = useState(null);
  const [categories, setCategories] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
   
    Promise.all([
      fetchListingById(id),
      fetchReviewsByListing(id).catch(() => ({ data: [] })),
      fetchCategories().catch(() => ({ data: [] })),
      fetchListingAvailability(id).catch(() => null),
    ])
      .then(([listingRes, reviewsRes, catsRes, availRes]) => {
        if (cancelled) return;
        setPeriods(availRes === null ? null : availRes?.data ?? availRes);

        const listingData = listingRes?.data ?? listingRes;
        setListing(listingData);

        setReviews(Array.isArray(reviewsRes) ? reviewsRes : reviewsRes?.data ?? []);
        setCategories(Array.isArray(catsRes) ? catsRes : catsRes?.data ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [id]);

  async function messageProvider() {
    setChatError('');
    setStartingChat(true);
    try {
      const { data } = await createConversation(
        { participantId: listing.providerId, listingId: listing.id },
        activeUser.id,
      );
      navigate(`/messages/${data.id}`);
    } catch (err) {
      setChatError(err.message);
      setStartingChat(false);
    }
  }

  const averageRating = useMemo(() => {
    if (!reviews.length) return null;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return sum / reviews.length;
  }, [reviews]);

  const ratingDistribution = useMemo(() => {
    const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach((r) => {
      const n = Number(r.rating);
      if (dist[n] !== undefined) dist[n] += 1;
    });
    return dist;
  }, [reviews]);

  if (loading) {
    return <main style={{ padding: 24 }}><p>Loading listing...</p></main>;
  }

  if (error) {
    return (
      <main style={{ padding: 24 }}>
        <p style={{ color: 'red' }}>Error: {error}</p>
        <Link to="/discovery">← Back to Discovery</Link>
      </main>
    );
  }

  if (!listing) {
    return (
      <main style={{ padding: 24 }}>
        <p>Listing not found.</p>
        <Link to="/discovery">← Back to Discovery</Link>
      </main>
    );
  }

  const categoryName = categories.find((c) => c.id === listing.categoryId)?.name ?? listing.categoryId;
  const price = listing.price ?? 0;
  const isFree = price === 0;
  const attrs = listing.attributes ?? {};
  const isOwnListing = activeUser && String(listing.providerId) === String(activeUser.id);
  const isArchived = listing.status === 'archived';
  const isInactive = listing.status === 'inactive';
  const canRequest = listing.requestable === true && !isOwnListing && !isArchived && !isInactive;

  return (
    <main style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
      <Link to="/discovery">← Back to Discovery</Link>
      <h1>{listing.title}</h1>
      <FavouriteButton id={listing.id} title={listing.title} />

      {listing.images?.length > 0 && (
        <img
          src={`http://localhost:3001${listing.images[0]}`}
          alt={listing.title}
          style={{ maxWidth: '100%', maxHeight: 320, borderRadius: 8, background: '#f0f0f0', objectFit: 'cover' }}
        />
      )}

      <p style={{ fontSize: 16 }}>{listing.description}</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, margin: '16px 0' }}>
        <div><strong>Price:</strong> {isFree ? 'Free' : `${(price / 100).toFixed(2)} AZN / ${listing.pricingUnit || 'day'}`}</div>
        <div><strong>Category:</strong> {categoryName}</div>
        <div><strong>Condition:</strong> {attrs.condition ?? '—'}</div>
        <div><strong>Max rental days:</strong> {attrs.maxRentalDays ?? '—'}</div>
        <div><strong>Collection location:</strong> {attrs.collectionLocation ?? '—'}</div>
        <div><strong>Total quantity:</strong> {listing.quantity ?? '—'}</div>
        <div><strong>Available now:</strong> {listing.availableQuantity ?? '—'}</div>
        <div><strong>Status:</strong> {listing.status ?? '—'}</div>
      </div>

      <div style={{ margin: '16px 0' }}>
        <strong>Provider:</strong>{' '}
        <Link to={`/users/${listing.providerId}`}>{listing.providerId}</Link>
        {!isOwnListing && (
          <div style={{ marginTop: 12 }}>
            <button type="button" onClick={messageProvider} disabled={startingChat}>
              {startingChat ? 'Opening chat...' : 'Message provider'}
            </button>
            {chatError && <p role="alert">{chatError}</p>}
          </div>
        )}
      </div>

      <section style={{ margin: '20px 0', padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
        <h2 style={{ marginTop: 0 }}>Availability</h2>
        {periods === null ? (
          <p>Could not load availability. Refresh the page to try again.</p>
        ) : periods.length === 0 ? (
          <p>No availability periods defined for this listing.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {periods.map((p) => (
              <li key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid #eee' }}>
                <strong>{p.startDate} → {p.endDate}</strong> — capacity {p.capacity}, available {p.availableQuantity}
                <span style={{ marginLeft: 8, fontSize: 12 }}>
                  [{p.status}]
                  {p.expired ? ' (expired)' : ''}
                  {p.overdue ? ' (overdue)' : ''}
                  {p.commitmentConflict ? ' (commitment conflict)' : ''}
                  {p.requestable ? ' (requestable)' : ' (not requestable)'}
                </span>
             </li>
           ))}
          </ul>
        )}
      </section>
      {/* Request eligibility & actions */}
      <section style={{ margin: '24px 0', padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
        <h2 style={{ marginTop: 0 }}>Request this resource</h2>

        {listing.expired && (
          <p style={{ color: '#b91c1c' }}>All availability periods for this listing have expired.</p>
        )}
        {listing.availableQuantity === 0 && (
          <p style={{ color: '#b91c1c' }}>Currently no availability.</p>
        )}
        {isOwnListing && (
          <p style={{ color: '#b45309' }}>This is your own listing — you cannot request it.</p>
        )}

        {!isOwnListing && isArchived && (
          <p style={{ color: '#b91c1c' }}>This listing is archived and can no longer be requested.</p>
        )}

        {!isOwnListing && isInactive && (
          <p style={{ color: '#b91c1c' }}>This listing is currently inactive and cannot receive new requests.</p>
        )}

        {!isOwnListing && !isArchived && !isInactive && !listing.requestable && (
          <p style={{ color: '#b91c1c' }}>
            This listing is currently not requestable ({listing.availableQuantity === 0 ? 'no availability' : 'unavailable'}).
          </p>
        )}

        {canRequest && (
          <Link to={`/listings/${listing.id}/request`}>
            <button type="button">Request this resource</button>
          </Link>
        )}
      </section>

      <hr style={{ margin: '24px 0' }} />

      <h2>Reviews ({reviews.length})</h2>

      {averageRating !== null && (
        <div style={{ marginBottom: 16 }}>
          <strong>Average rating: {averageRating.toFixed(1)} / 5</strong>
          <div style={{ marginTop: 8 }}>
            {[5, 4, 3, 2, 1].map((star) => (
              <div key={star} style={{ fontSize: 13 }}>
                {star}★: {ratingDistribution[star]} ({reviews.length ? ((ratingDistribution[star] / reviews.length) * 100).toFixed(0) : 0}%)
              </div>
            ))}
          </div>
        </div>
      )}

      {reviews.length === 0 ? (
        <p>No reviews yet.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {reviews.map((r) => (
            <li key={r.id} style={{ marginBottom: 12, padding: 12, border: '1px solid #eee', borderRadius: 6 }}>
              <strong>{r.rating}/5</strong> — {r.comment ?? ''}
              <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                By {r.authorId} • {new Date(r.createdAt).toLocaleDateString()}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}