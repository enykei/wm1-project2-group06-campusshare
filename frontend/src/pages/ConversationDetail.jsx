import { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchMessages, sendMessage, markConversationRead } from '../api/messaging';

export default function ConversationDetail() {
  const { id } = useParams();
  return <Thread key={id} id={id} />;
}

function Thread({ id }) {
  const { activeUser, users } = useUser();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetchMessages(id, activeUser.id)
      .then((res) => {
        if (cancelled) return undefined;
        setMessages(res.data);
        // A failed read receipt should not hide the thread.
        return markConversationRead(id, activeUser.id)
          .then(() => window.dispatchEvent(new Event('messages-read')))
          .catch(() => {});
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, activeUser.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSendError(null);
    setSending(true);
    try {
      const { data } = await sendMessage(id, text.trim(), activeUser.id);
      setMessages((prev) => [...prev, data]);
      setText('');
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  const senderName = (senderId) => users.find((u) => u.id === senderId)?.name ?? senderId;

  if (loading) return <main style={{ padding: 24 }}><p>Loading messages...</p></main>;
  if (error) {
    return (
      <main style={{ padding: 24 }}>
        <p style={{ color: 'red' }}>Error: {error}</p>
        <Link to="/messages">← Back to Messages</Link>
      </main>
    );
  }

  return (
    <main style={{ padding: 24, maxWidth: 800, margin: '0 auto' }}>
      <Link to="/messages">← Back to Messages</Link>
      <h1>Conversation</h1>
      <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, maxHeight: 420, overflowY: 'auto', marginBottom: 16 }}>
        {messages.length === 0 ? (
          <p>No messages yet. Start the conversation.</p>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === activeUser.id;
            return (
              <div key={m.id} style={{ marginBottom: 10, textAlign: mine ? 'right' : 'left' }}>
                <div style={{ display: 'inline-block', padding: '8px 12px', borderRadius: 10, background: mine ? '#dbeafe' : '#f3f4f6', color: '#111', maxWidth: '75%', textAlign: 'left', overflowWrap: 'anywhere' }}>
                  <div style={{ fontSize: 12, color: '#555', marginBottom: 2 }}>
                    {senderName(m.senderId)} • {new Date(m.createdAt).toLocaleString()}
                  </div>
                  <div>{m.body}</div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
        <input type="text" aria-label="Message" maxLength={2000} value={text}
          onChange={(e) => setText(e.target.value)} placeholder="Type a message..." style={{ flex: 1 }} />
        <button type="submit" disabled={sending || !text.trim()}>{sending ? 'Sending...' : 'Send'}</button>
      </form>
      {sendError && <p style={{ color: 'red' }}>{sendError}</p>}
    </main>
  );
}