import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';

export default function UserSwitcher() {
  const { users, activeUser, selectUser } = useUser();

  return (
    <header className="account-bar">
      <Link to="/" className="brand">CampusShare</Link>

      <nav>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/profile">My Profile</Link>
        <Link to="/favourites">Favourites</Link>
        <Link to="/transactions">Transactions</Link>
        <Link to="/wanted">Wanted Board</Link>
        <Link to="/messages">Messages</Link>

        {activeUser.roles.includes('consumer') && (
          <Link to="/discovery">Discover</Link>
        )}

        {activeUser.roles.includes('provider') && (
          <Link to="/provider">My Listings</Link>
        )}
        {activeUser.roles.includes('consumer') && (
          <Link to="/bundle">Bundle Planner</Link>
        )}

      </nav>

      <label>
        Active user
        <select
          value={activeUser.id}
          onChange={(e) =>
            selectUser(users.find(user => user.id === e.target.value))
          }
        >
          {users.map(user => (
            <option key={user.id} value={user.id}>
              {user.name} — {user.roles.join(', ')}
            </option>
          ))}
        </select>
      </label>
    </header>
  );
}