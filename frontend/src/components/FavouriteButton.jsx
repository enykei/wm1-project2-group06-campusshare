import { useFavourites } from '../context/FavouritesContext';
import '../favourites.css';

export default function FavouriteButton({ id, title }) {
  const { isFavourite, toggleFavourite } = useFavourites();
  const saved = isFavourite(id);
  const action = saved ? 'Remove from favourites' : 'Add to favourites';
  return (
    <button type="button" className="favourite-button" title={action}
      aria-label={action + ': ' + title} onClick={() => toggleFavourite(id)}>
      <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
      {saved ? 'Remove' : 'Save'}
    </button>
  );
}
