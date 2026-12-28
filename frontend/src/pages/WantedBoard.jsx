import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { fetchCategories, fetchListings } from '../api/listings';
import {
  fetchWantedRequests,
  createWantedRequest,
  updateWantedRequest,
  submitWantedResponse,
  acceptWantedResponse,
} from '../api/wanted';

const EMPTY_FORM = {
  title: '',
  description: '',
  startDate: '',
  endDate: '',
  categoryId: '',
  maxBudgetAzn: '',
};

export default function WantedBoard() {
  const { activeUser, users } = useUser();
  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  const [filterStatus, setFilterStatus] = useState('open');
  const [filterCategory, setFilterCategory] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const [responseFor, setResponseFor] = useState(null);
  const [respListingId, setRespListingId] = useState('');
  const [respMessage, setRespMessage] = useState('');
  const [respError, setRespError] = useState(null);

  useEffect(() => {
    fetchCategories()
      .then((res) => setCategories(Array.isArray(res) ? res : res?.data ?? []))
      .catch(() => {});
    fetchListings({ limit: 100, status: 'active' })
      .then((res) => setListings(Array.isArray(res) ? res : res?.data ?? []))
      .catch(() => {});
  }, []);

  async function loadRequests() {
    setLoading(true);
    setError(null);
    try {
      const params = { limit: 100 };
      if (filterStatus) params.status = filterStatus;
      if (filterCategory) params.categoryId = filterCategory;
      if (sortBy) params.sort = sortBy;
      const res = await fetchWantedRequests(params);
      setRequests(Array.isArray(res) ? res : res?.data ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, [filterStatus, filterCategory, sortBy]);

  const categoryMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => { map[c.id] = c.name; });
    return map;
  }, [categories]);

  const myListings = useMemo(
    () => listings.filter((l) => l.providerId === activeUser?.id && l.status === 'active'),
    [listings, activeUser?.id]
  );

  function validateForm() {
    if (!form.title.trim()) return 'Title is required.';
    if (!form.description.trim()) return 'Description is required.';
    if (!form.startDate || !form.endDate) return 'Start and end dates are required.';
    if (form.endDate < form.startDate) return 'End date must be on or after start date.';
    if (form.maxBudgetAzn !== '' && (Number.isNaN(Number(form.maxBudgetAzn)) || Number(form.maxBudgetAzn) < 0)) {
      return 'Max budget must be 0 or more.';
    }
    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const err = validateForm();
    if (err) { setError(err); return; }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      categoryId: form.categoryId || undefined,
      maxBudget: form.maxBudgetAzn !== '' ? Math.round(Number(form.maxBudgetAzn) * 100) : undefined,
    };

    try {
      if (editingId) {
        await updateWantedRequest(editingId, payload, activeUser.id);
        setMessage('Request updated.');
      } else {
        await createWantedRequest(payload, activeUser.id);
        setMessage('Request posted.');
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadRequests();
    } catch (err2) {
      setError(err2.message);
    }
  }

  function startEdit(req) {
    setEditingId(req.id);
    setError(null);
    setMessage(null);
    setForm({
      title: req.title,
      description: req.description,
      startDate: req.startDate,
      endDate: req.endDate,
      categoryId: req.categoryId ?? '',
      maxBudgetAzn: req.maxBudget != null ? (req.maxBudget / 100).toString() : '',
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
  }

  async function handleClose(id) {
    try {
      await updateWantedRequest(id, { status: 'closed' }, activeUser.id);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  }

  function openResponse(req) {
    setResponseFor(req.id);
    setRespListingId('');
    setRespMessage('');
    setRespError(null);
  }

  async function submitResponse(e) {
    e.preventDefault();
    setRespError(null);
    if (!respListingId) { setRespError('Choose one of your active listings.'); return; }
    try {
      await submitWantedResponse(
        responseFor,
        { listingId: respListingId, message: respMessage.trim() || undefined },
        activeUser.id
      );
      setResponseFor(null);
      await loadRequests();
    } catch (err) {
      setRespError(err.message);
    }
  }

  async function handleAccept(requestId, responseId) {
    try {
      await acceptWantedResponse(requestId, responseId, activeUser.id);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  }

  const canCreate = activeUser?.roles?.includes('consumer');

  return (
    <main style={{ padding: 24, maxWidth: 1000, margin: '0 auto' }}>
      <h1>Community Resource Requests (Wanted Board)</h1>

      {error && <p style={{ color: 'red' }}>{error}</p>}
      {message && <p style={{ color: 'green' }}>{message}</p>}

      {canCreate && (
        <section style={{ marginBottom: 24, padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
          <h2 style={{ marginTop: 0 }}>{editingId ? 'Edit request' : 'Post a wanted request'}</h2>
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 10 }}>
            <label>
              Title
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            <label>
              Description
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            <div style={{ display: 'flex', gap: 12 }}>
              <label>
                Start date
                <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </label>
              <label>
                End date
                <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <label>
                Category (optional)
                <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">Any</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Max budget AZN (optional)
                <input type="number" min="0" step="0.01" value={form.maxBudgetAzn} onChange={(e) => setForm({ ...form, maxBudgetAzn: e.target.value })} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit">{editingId ? 'Save changes' : 'Post request'}</button>
              {editingId && <button type="button" onClick={cancelEdit}>Cancel</button>}
            </div>
          </form>
        </section>
      )}

      <section>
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
        {!loading && requests.length === 0 && <p>No wanted requests match.</p>}

        {!loading && requests.length > 0 && (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {requests.map((r) => {
              const isAuthor = r.authorId === activeUser.id;
              const isProvider = activeUser.roles?.includes('provider');
              return (
                <li key={r.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <h3 style={{ margin: '0 0 4px' }}>{r.title}</h3>
                      <p style={{ margin: '0 0 6px' }}>{r.description}</p>
                      <div style={{ fontSize: 13, color: '#555' }}>
                        {r.startDate} → {r.endDate} •{' '}
                        {r.categoryId ? categoryMap[r.categoryId] ?? r.categoryId : 'Any category'} •{' '}
                        {r.maxBudget != null ? `Max ${(r.maxBudget / 100).toFixed(2)} AZN` : 'No max budget'}
                      </div>
                      <div style={{ fontSize: 12, color: '#777', marginTop: 4 }}>
                        Posted by {users.find((u) => u.id === r.authorId)?.name ?? r.authorId} • Status: <strong>{r.status}</strong>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {isAuthor && r.status === 'open' && (
                        <>
                          <button type="button" onClick={() => startEdit(r)}>Edit</button>
                          <button type="button" onClick={() => handleClose(r.id)}>Close</button>
                        </>
                      )}
                      {!isAuthor && r.status === 'open' && isProvider && (
                        <button type="button" onClick={() => openResponse(r)}>Respond with listing</button>
                      )}
                    </div>
                  </div>

                  {responseFor === r.id && (
                    <form onSubmit={submitResponse} style={{ marginTop: 12, padding: 12, border: '1px solid #ccc', borderRadius: 6 }}>
                      <h4 style={{ marginTop: 0 }}>Respond to this request</h4>
                      <label>
                        Your listing
                        <select value={respListingId} onChange={(e) => setRespListingId(e.target.value)}>
                          <option value="">Select a listing</option>
                          {myListings.map((l) => (
                            <option key={l.id} value={l.id}>{l.title}</option>
                          ))}
                        </select>
                      </label>
                      <label style={{ display: 'block', marginTop: 8 }}>
                        Message (optional)
                        <textarea value={respMessage} onChange={(e) => setRespMessage(e.target.value)} />
                      </label>
                      {respError && <p style={{ color: 'red' }}>{respError}</p>}
                      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                        <button type="submit">Send response</button>
                        <button type="button" onClick={() => setResponseFor(null)}>Cancel</button>
                      </div>
                    </form>
                  )}

                  {(r.responses?.length ?? 0) > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <strong>Responses ({r.responses.length})</strong>
                      <ul>
                        {r.responses.map((resp) => {
                          const listing = listings.find((l) => l.id === resp.listingId);
                          return (
                            <li key={resp.id} style={{ fontSize: 13 }}>
                              <Link to={`/listings/${resp.listingId}`}>
                                {listing?.title ?? resp.listingId}
                              </Link>{' '}
                              by {users.find((u) => u.id === resp.providerId)?.name ?? resp.providerId}
                              {resp.message ? ` — ${resp.message}` : ''}
                              {isAuthor && r.status === 'open' && (
                                <button
                                  type="button"
                                  style={{ marginLeft: 8 }}
                                  onClick={() => handleAccept(r.id, resp.id)}
                                >
                                  Accept
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}