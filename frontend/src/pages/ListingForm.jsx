import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import {
  fetchListingById,
  fetchCategories,
  createListing,
  updateListing,
} from '../api/listings';

const DEFAULT_IMAGE = '/images/campus-share.svg';

const EMPTY_FORM = {
  title: '',
  description: '',
  categoryId: '',
  priceAzn: '',
  quantity: 1,
  condition: 'good',
  maxRentalDays: 7,
  collectionLocation: '',
  imageUrl: DEFAULT_IMAGE,
};

const isValidImage = (v) => /^\/images\/[^?#]+$/.test(v) || /^https?:\/\/\S+$/i.test(v);

export default function ListingForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { activeUser } = useUser();
  const isProvider = Boolean(activeUser?.roles?.includes('provider'));

  const [form, setForm] = useState(EMPTY_FORM);
  const [categories, setCategories] = useState([]);
  const [loadedId, setLoadedId] = useState(null); 
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [blocked, setBlocked] = useState(null); 
  const [fieldErrors, setFieldErrors] = useState({});
  const [availabilityInfo, setAvailabilityInfo] = useState(null);

  const loading = isEdit && loadedId !== id;

  useEffect(() => {
    fetchCategories()
      .then((res) => setCategories(Array.isArray(res) ? res : res?.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return undefined;
    let cancelled = false;

    fetchListingById(id)
      .then((res) => {
        if (cancelled) return;
        const l = res?.data ?? res;
        if (!l) {
          setBlocked('Listing not found.');
        } else if (String(l.providerId) !== String(activeUser.id)) {
          setBlocked("You cannot edit another provider's listing.");
        } else if (l.status === 'archived') {
          setBlocked('Archived listings cannot be edited.');
        } else {
          setForm({
            title: l.title ?? '',
            description: l.description ?? '',
            categoryId: l.categoryId ?? '',
            priceAzn: l.price != null ? (l.price / 100).toString() : '',
            quantity: l.quantity ?? 1,
            condition: l.attributes?.condition ?? 'good',
            maxRentalDays: l.attributes?.maxRentalDays ?? 7,
            collectionLocation: l.attributes?.collectionLocation ?? '',
            imageUrl: l.images?.[0] ?? DEFAULT_IMAGE,
          });
          setAvailabilityInfo({
            quantity: l.quantity ?? 0,
            availableQuantity: l.availableQuantity ?? 0,
          });
        }
        setLoadedId(id);
      })
      .catch((err) => {
        if (cancelled) return;
        setBlocked(err.message);
        setLoadedId(id);
      });

    return () => { cancelled = true; };
  }, [id, isEdit, activeUser.id]);

  function validate() {
    const errs = {};
    if (form.title.trim().length < 3) errs.title = 'Title must be at least 3 characters';
    if (!form.description.trim()) errs.description = 'Description is required';
    if (!form.categoryId) errs.categoryId = 'Category is required';
    const priceNum = Number(form.priceAzn);
    if (form.priceAzn === '' || Number.isNaN(priceNum) || priceNum < 0) {
      errs.priceAzn = 'Enter a price of 0 or more (0 = free)';
    }
    const qty = Number(form.quantity);
    if (!Number.isInteger(qty) || qty < 1) errs.quantity = 'Quantity must be a whole number, at least 1';
    const maxDays = Number(form.maxRentalDays);
    if (!Number.isInteger(maxDays) || maxDays < 1) errs.maxRentalDays = 'Max rental days must be a whole number, at least 1';
    if (!form.collectionLocation.trim()) errs.collectionLocation = 'Collection location is required';
    if (form.imageUrl.trim() && !isValidImage(form.imageUrl.trim())) {
      errs.imageUrl = 'Use /images/... or a full http(s) URL';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (!validate()) return;


    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      categoryId: form.categoryId,
      price: Math.round(Number(form.priceAzn) * 100),
      quantity: Number(form.quantity),
      attributes: {
        condition: form.condition,
        maxRentalDays: Number(form.maxRentalDays),
        collectionLocation: form.collectionLocation.trim(),
      },
      images: [form.imageUrl.trim() || DEFAULT_IMAGE],
    };

    setSaving(true);
    try {
      if (isEdit) {
        await updateListing(id, payload, activeUser.id);
      } else {
        await createListing(payload, activeUser.id);
      }
      navigate('/provider');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!isProvider) {
    return <main style={{ padding: 24 }}><p>This account cannot offer resources.</p></main>;
  }
  if (loading) return <main style={{ padding: 24 }}><p>Loading listing...</p></main>;
  if (blocked) {
    return (
      <main style={{ padding: 24 }}>
        <p style={{ color: 'red' }}>{blocked}</p>
        <Link to="/provider">Back to My Listings</Link>
      </main>
    );
  }

  const errText = (key) =>
    fieldErrors[key] && <span style={{ color: 'red', fontSize: 12 }}>{fieldErrors[key]}</span>;

  return (
    <main style={{ padding: 24, maxWidth: 700, margin: '0 auto' }}>
      <Link to="/provider">← Back to My Listings</Link>
      <h1>{isEdit ? 'Edit Listing' : 'Create New Listing'}</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {isEdit && availabilityInfo && (
        <p style={{ fontSize: 13, color: '#555' }}>
          Availability: {availabilityInfo.availableQuantity} / {availabilityInfo.quantity} available
        </p>
      )}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label>
          Title
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          {errText('title')}
        </label>
        <label>
          Description
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          {errText('description')}
        </label>
        <label>
          Category
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">Select category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {errText('categoryId')}
        </label>
        <label>
          Price per day (AZN, 0 = free)
          <input type="number" min="0" step="0.01" value={form.priceAzn} onChange={(e) => setForm({ ...form, priceAzn: e.target.value })} />
          {errText('priceAzn')}
        </label>
        <label>
          Quantity
          <input type="number" min="1" step="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          {errText('quantity')}
        </label>
        <label>
          Condition
          <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
            <option value="new">New</option>
            <option value="excellent">Excellent</option>
            <option value="good">Good</option>
            <option value="fair">Fair</option>
            <option value="poor">Poor</option>
          </select>
        </label>
        <label>
          Max rental days
          <input type="number" min="1" step="1" value={form.maxRentalDays} onChange={(e) => setForm({ ...form, maxRentalDays: e.target.value })} />
          {errText('maxRentalDays')}
        </label>
        <label>
          Collection location
          <input value={form.collectionLocation} onChange={(e) => setForm({ ...form, collectionLocation: e.target.value })} />
          {errText('collectionLocation')}
        </label>
        <label>
          Image URL (optional)
          <input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
          {errText('imageUrl')}
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create listing'}
        </button>
      </form>
    </main>
  );
}