import { apiFetch } from './client';

export function fetchListings(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  });
  const query = qs.toString();
  return apiFetch(`/listings${query ? `?${query}` : ''}`);
}

export function fetchListingById(id) {
  return apiFetch(`/listings/${encodeURIComponent(id)}`);
}

export function fetchCategories() {
  return apiFetch('/categories');
}