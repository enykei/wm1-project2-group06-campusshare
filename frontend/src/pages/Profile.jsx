import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';

export default function Profile() {
  const { activeUser, saveProfile } = useUser();
  const [name, setName] = useState(activeUser.name);
  const [bio, setBio] = useState(activeUser.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setStatus('Please enter your name.');
      return;
    }
    setSaving(true);
    setStatus('Saving...');
    try {
      await saveProfile({ name: name.trim(), bio });
      setName(name.trim());
      setStatus('Profile saved successfully.');
    } catch (error) {
      setStatus('Error: ' + error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="members">
      <h1>My Profile</h1>
      <p>{activeUser.roles.join(', ')}</p>

      <form onSubmit={handleSubmit} onChange={() => setStatus('')}>
        <label>
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            disabled={saving}
            required
          />
        </label>

        <label>
          Bio
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={2000}
            rows={5}
            disabled={saving}
          />
        </label>

        <button type="submit" disabled={saving}>
          Save Changes
        </button>

        <p role="status">{status}</p>
      </form>

      <Link to={`/users/${activeUser.id}`}>
        View Public Profile
      </Link>
    </main>
  );
}