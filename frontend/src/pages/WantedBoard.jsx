import { useEffect, useState, useMemo } from 'react';
import { useUser } from '../context/UserContext';
import { fetchCategories } from '../api/listings';
import { fetchWantedRequests } from '../api/wanted';

export default function WantedBoard() {
  const { activeUser } = useUser();
  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filterStatus, setFilterStatus] = useState('open');
  const [filterCategory, setFilterCategory] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');

  useEffect(() => {
    fetchCategories()
      .then((res) => setCategories(Array.isArray(res) ? res : res?.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = { limit: 100 };
    if (filterStatus) params.status = filterStatus;
    if (filterCategory) params.categoryId = filterCategory;
    if (sortBy) params.sort = sortBy;

    fetchWantedRequests(params)
      .then((res) => {
        if (cancelled) return;
        setRequests(Array.isArray(res) ? res : res?.data ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [filterStatus, filterCategory, sortBy]);

  const categoryMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => { map[c.id] = c.name; });
    return map;
  }, [categories]);

  return (
    <main style={{ padding: 24, maxWidth: 1000, margin: '0 auto' }}>
      <h1>Community Resource Requests (Wanted Board)</h1>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <label>
          Status
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All</option>
            <option value="open">Open</option>
            <option value="fulfilled">Fulfilled</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <label>
          Category
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="">Any</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          Sort
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="createdAt">Newest first</option>
            <option value="startDate">Start date</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </div>

      {loading && <p>Loading wanted requests...</p>}
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      {!loading && !error && requests.length === 0 && <p>No wanted requests match.</p>}

      {!loading && !error && requests.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {requests.map((r) => (
            <li key={r.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 12 }}>
              <h3 style={{ margin: '0 0 4px' }}>{r.title}</h3>
              <p style={{ margin: '0 0 6px' }}>{r.description}</p>
              <div style={{ fontSize: 13, color: '#555' }}>
                {r.startDate} → {r.endDate} •{' '}
                {r.categoryId ? categoryMap[r.categoryId] ?? r.categoryId : 'Any category'} •{' '}
                {r.maxBudget != null ? `Max ${(r.maxBudget / 100).toFixed(2)} AZN` : 'No max budget'}
              </div>
              <div style={{ fontSize: 12, color: '#777', marginTop: 4 }}>
                Status: <strong>{r.status}</strong>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}