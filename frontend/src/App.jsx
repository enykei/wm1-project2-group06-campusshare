import Favourites from './pages/Favourites';
import ListingDetail from './pages/ListingDetail';
import Discovery from './pages/Discovery';
import ProviderListings from './pages/ProviderListings';
import { Link, Routes, Route } from 'react-router-dom';
import { useUser } from './context/UserContext';
import UserSwitcher from './components/UserSwitcher';
import Profile from './pages/Profile';
import PublicProfile from './pages/PublicProfile';
import './members.css';

function Home() {
  const { users, activeUser } = useUser();

  return (
    <main className="members">
      <h1>Campus Members</h1>
      <p>Active user: {activeUser.name}</p>

      <ul>
        {users.map(user => (
          <li key={user.id}>
            <Link to={`/users/${user.id}`}>
              {user.name}
            </Link>
            <small>{user.roles.join(', ')}</small>
          </li>
        ))}
      </ul>
    </main>
  );
}
function DiscoveryPlaceholder() {
  return (
    <main>
      <h1>Discovery</h1>
      <p>Coming soon</p>
    </main>
  );
}
function ProviderPlaceholder() {
  const { activeUser } = useUser();

  return (
    <main>
      {activeUser.roles.includes('provider') ? (
        <>
          <h1>My Listings</h1>
          <p>Coming soon</p>
        </>
      ) : (
        <p>This account cannot offer resources.</p>
      )}
    </main>
  );
}
function NotFound() {
  return (
    <main>
      <h1>404</h1>
      <p>Page not found</p>
      <Link to="/">Back to Home</Link>
    </main>
  );
}
export default function App() {
  const { activeUser, loading, error } = useUser();

  if (loading) return <p>Loading users...</p>;
  if (error) return <p>Error: {error}</p>;
  if (!activeUser) return <p>No users available.</p>;

  return (
    <>
      <UserSwitcher />

      <Routes key={activeUser.id}>
        <Route path="/" element={<Home />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/users/:id" element={<PublicProfile />} />
        <Route path="/favourites" element={<Favourites />} />
        <Route path="/discovery" element={<Discovery />} />
        <Route path="/listings/:id" element={<ListingDetail />} />
        <Route path="/provider" element={<ProviderListings />} />
        <Route path="/provider/listings" element={<ProviderListings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}