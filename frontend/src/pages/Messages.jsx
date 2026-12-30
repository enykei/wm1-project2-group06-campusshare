import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchConversations } from '../api/messaging';

export default function Messages() {
  const { activeUser, users } = useUser();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchConversations(activeUser.id)
      .then((res) => { if (!cancelled) setConversations(res.data); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [activeUser.id]);

  function otherParticipant(conv) {
    const otherId = conv.participantIds.find((pid) => pid !== activeUser.id);
    return users.find((u) => u.id === otherId)?.name ?? otherId;
  }

  if (loading) return <main style={{ padding: 24 }}><p>Loading conversations...</p></main>;
  if (error) return <main style={{ padding: 24 }}><p style={{ color: 'red' }}>Error: {error}</p></main>;

  return (
    <main style={{ padding: 24, maxWidth: 800, margin: '0 auto' }}>
      <h1>Messages</h1>
      {conversations.length === 0 ? (
        <p>No conversations yet. Start one from a listing or transaction.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {conversations.map((c) => (
            <li key={c.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 10 }}>
              <Link to={`/messages/${c.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <strong>{otherParticipant(c)}</strong>
                    {c.listingId && <span style={{ fontSize: 12, color: '#666' }}> — listing {c.listingId}</span>}
                    {c.transactionId && <span style={{ fontSize: 12, color: '#666' }}> — request</span>}
                    <div style={{ fontSize: 13, color: '#555', marginTop: 4 }}>
                      {c.lastMessage ? c.lastMessage.body : 'No messages yet'}
                    </div>
                  </div>
                  {c.unreadCount > 0 && (
                    <span style={{ alignSelf: 'start', background: '#d33', color: '#fff', borderRadius: 12, padding: '2px 8px', fontSize: 12 }}>
                      {c.unreadCount} unread
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}