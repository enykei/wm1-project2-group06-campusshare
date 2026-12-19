import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchUserById } from '../api/users';

export default function PublicProfile() {
  const { id } = useParams();
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    
    fetchUserById(id)
      .then(user => {
        if (!cancelled) {
          setResult({ id, user });
        }
      })
      .catch(error => {
        if (!cancelled) {
          setResult({ id, error: error.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);
  if (result?.id !== id) {
    return <p>Loading profile...</p>;
  }
  const { user, error } = result;

  return (
    <main className="members">
      {user ? (
        <>
          <h1>{user.name}</h1>
          <strong>{user.roles.join(', ')}</strong>
          <p>{user.bio || 'No bio yet.'}</p>
        </>
      ) : (
        <p role="alert">{error || 'User not found.'}</p>
      )}

      <Link to="/">Back to Home</Link>
    </main>
  );
}