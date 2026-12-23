import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchListingById } from '../api/listings';
import { useFavourites } from '../context/FavouritesContext';
import ListingCard from '../components/ListingCard';
import FavouriteButton from '../components/FavouriteButton';

function SavedListing({ id }) {
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchListingById(id)
      .then(result => {
        if (!cancelled) setListing(result.data ?? result);
      })
      .catch(err => {
        if (!cancelled) setError(err.status === 404 || err.status === 410 ? 'Unavailable' : 'Could not load listing');
      });
    return () => { cancelled = true; };
  }, [id, attempt]);
  if (error) {
    return (
      <div className="saved-error">
        <p>{error} · {id}</p>
        {error !== 'Unavailable' && (
          <button type="button" onClick={() => { setError(''); setAttempt(attempt + 1); }}>Retry</button>
        )}
        <FavouriteButton id={id} title={id} />
      </div>
    );
  }
  if (!listing) return <p role="status">Loading listing…</p>;
  return <ListingCard listing={listing} categoryName={listing.category?.name} />;
}

export default function Favourites() {
  const { favourites } = useFavourites();
  return (
    <main className="saved-page">
      <h1>Favourites</h1>
      {!favourites.length && <p>No favourites yet. Save a listing to see it here.</p>}
      <Link to="/discovery">Browse listings</Link>
      <div className="saved-grid">
        {favourites.map(id => <SavedListing key={id} id={id} />)}
      </div>
    </main>
  );
}
