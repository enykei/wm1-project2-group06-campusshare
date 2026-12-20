import { createContext, useContext, useState, useEffect } from 'react';
import { fetchUsers, updateUser } from '../api/users';

const UserContext = createContext(null);
const storageKey = 'campusShare.activeUserId';

export function UserProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(storageKey));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const activeUser = users.find(user => user.id === selectedId) ?? users[0] ?? null;

  useEffect(() => {
    let cancelled = false;
    fetchUsers()
      .then(list => { if (!cancelled) setUsers(list); })
      .catch(err => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  function selectUser(user) {
    setSelectedId(user.id);
    localStorage.setItem(storageKey, user.id);
  }

  async function saveProfile(updates) {
    const saved = await updateUser(activeUser.id, updates);
    // A late response must never switch the account back.
    setUsers(list => list.map(user => user.id === saved.id
      ? { ...user, name: saved.name, bio: saved.bio }
      : user));
  }

  return (
    <UserContext.Provider value={{ users, activeUser, selectUser, saveProfile, loading, error }}>
      {children}
    </UserContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within UserProvider');
  return ctx;
}
