import FavouriteButton from './FavouriteButton';
import { Link } from 'react-router-dom';

export default function ListingCard({ listing, categoryName }) {
  const price = listing.price ?? 0;
  const isFree = price === 0;
  const condition = listing.attributes?.condition ?? '—';

  return (
    <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="listing-heading">
        <h3 style={{ margin: 0 }}>
          <Link to={`/listings/${listing.id}`}>{listing.title}</Link>
        </h3>
        <FavouriteButton id={listing.id} title={listing.title} />
      </div>
      <p style={{ margin: 0, color: '#555' }}>{listing.description}</p>
      <div style={{ fontSize: 14 }}>
        <strong>{isFree ? 'Free' : `${(price / 100).toFixed(2)} AZN / ${listing.pricingUnit || 'day'}`}</strong>
      </div>
      <div style={{ fontSize: 13, color: '#666' }}>
        Category: {categoryName ?? listing.categoryId} • Condition: {condition}
      </div>
      {listing.expired && (
        <div style={{ fontSize: 12, color: '#b91c1c' }}>Expired</div>
      )}
      <div style={{ fontSize: 13 }}>
        Status: <strong>{listing.requestable === false && (!listing.status || listing.status === 'active') ? 'Unavailable' : listing.status ?? 'active'}</strong>
      </div>
    </div>
  );
}