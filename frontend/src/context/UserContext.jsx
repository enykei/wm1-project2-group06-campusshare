import { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '../api/client';

const UserContext = createContext(null);

export function UserProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [activeUser, setActiveUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch('/users')
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : data?.data ?? [];
        setUsers(list);
        const savedId = localStorage.getItem('campusShare.activeUserId');
        const saved = list.find((u) => String(u.id) === String(savedId));
        setActiveUser(saved ?? list[0] ?? null);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  function selectUser(user) {
    setActiveUser(user);
    if (user) localStorage.setItem('campusShare.activeUserId', String(user.id));
    else localStorage.removeItem('campusShare.activeUserId');
  }

  return (
    <UserContext.Provider value={{ users, activeUser, selectUser, loading, error }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within UserProvider');
  return ctx;
}