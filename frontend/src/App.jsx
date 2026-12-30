import Messages from './pages/Messages';
import ConversationDetail from './pages/ConversationDetail';
import BundlePlanner from './pages/BundlePlanner';
import Transactions from './pages/Transactions';
import TransactionDetail from './pages/TransactionDetail';
import './transactions.css';
import WantedBoard from './pages/WantedBoard';
import RequestConfig from './pages/RequestConfig';
import Dashboard from './pages/Dashboard';
import Favourites from './pages/Favourites';
import ListingDetail from './pages/ListingDetail';
import Discovery from './pages/Discovery';
import ProviderListings from './pages/ProviderListings';
import ListingForm from './pages/ListingForm';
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
        <Route path="/bundle" element={<BundlePlanner />} />
        <Route path="/" element={<Home />} />
        <Route path="/wanted" element={<WantedBoard />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/users/:id" element={<PublicProfile />} />
        <Route path="/favourites" element={<Favourites />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/transactions/:id" element={<TransactionDetail />} />
        <Route path="/discovery" element={<Discovery />} />
        <Route path="/listings/:id" element={<ListingDetail />} />
        <Route path="/listings/:id/request" element={<RequestConfig />} />
        <Route path="/provider" element={<ProviderListings />} />
        <Route path="/provider/listings" element={<ProviderListings />} />
        <Route path="/provider/listings/new" element={<ListingForm />} />
        <Route path="/provider/listings/:id/edit" element={<ListingForm />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/messages/:id" element={<ConversationDetail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}