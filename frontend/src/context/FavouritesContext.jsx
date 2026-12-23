import { createContext, useContext, useState } from 'react';
import { useUser } from './UserContext';

const FavouritesContext = createContext(null);

function readIds(key) {
  try {
    const ids = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(ids) ? [...new Set(ids.filter(id => typeof id === 'string' && id))] : [];
  } catch {
    return [];
  }
}

export function FavouritesProvider({ children }) {
  const { activeUser } = useUser();
  const id = activeUser?.id;
  return <UserFavourites key={id} userId={id}>{children}</UserFavourites>;
}

function UserFavourites({ userId, children }) {
  const key = 'campusShare.favourites.' + userId;
  const [favourites, setFavourites] = useState(() => userId ? readIds(key) : []);
  const [error, setError] = useState('');
  function isFavourite(id) {
    return favourites.includes(id);
  }
  function toggleFavourite(id) {
    if (!userId) return;
    const next = isFavourite(id) ? favourites.filter(item => item !== id) : [...favourites, id];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setFavourites(next);
      setError('');
    } catch {
      setError('Could not save favourites. Check your browser storage settings.');
    }
  }
  return (
    <FavouritesContext.Provider value={{ favourites, isFavourite, toggleFavourite }}>
      {error && <p role="alert">{error}</p>}
      {children}
    </FavouritesContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFavourites() {
  return useContext(FavouritesContext);
}
