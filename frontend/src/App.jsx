import { Routes, Route, Link } from 'react-router-dom';
import { useUser } from './context/UserContext';

function Home() {
  const { activeUser, users, selectUser, loading, error } = useUser();

  if (loading) return <p>Loading users...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <main style={{ padding: 24 }}>
      <h1>CampusShare</h1>
      <p>Active user: {activeUser ? activeUser.name : 'none'}</p>
      <select
        value={activeUser?.id ?? ''}
        onChange={(e) => {
          const u = users.find((x) => String(x.id) === e.target.value);
          if (u) selectUser(u);
        }}
      >
        {users.map((u) => (
          <option key={u.id} value={u.id}>{u.name}</option>
        ))}
      </select>
      <p><Link to="/discovery">Go to Discovery (placeholder)</Link></p>
    </main>
  );
}

function DiscoveryPlaceholder() {
  return <main style={{ padding: 24 }}><h1>Discovery</h1><p>Coming soon</p></main>;
}

function NotFound() {
  return <main style={{ padding: 24 }}><h1>404</h1><p>Page not found</p></main>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/discovery" element={<DiscoveryPlaceholder />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}