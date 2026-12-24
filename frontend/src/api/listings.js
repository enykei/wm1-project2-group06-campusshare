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


export function createListing(payload, userId) {
  return apiFetch('/listings', { method: 'POST', body: payload, userId });
}

export function updateListing(id, payload, userId) {
  return apiFetch(`/listings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    userId,
  });
}


export function archiveListing(id, userId) {
  return apiFetch(`/listings/${encodeURIComponent(id)}`, { method: 'DELETE', userId });
}


export async function fetchProviderListings(providerId) {
  const all = [];
  for (const status of ['active', 'inactive', 'archived']) {
    for (let page = 1; ; page++) {
      const res = await fetchListings({ providerId, status, page, limit: 100 });
      all.push(...(res?.data ?? []));
      if (!res?.pagination?.hasNextPage) break;
    }
  }
  return all;
}

export function fetchListingAvailability(listingId) {
  return apiFetch(`/listings/${encodeURIComponent(listingId)}/availability`);
}

export function checkListingAvailability(listingId, { quantity, startDate, endDate }) {
  const qs = new URLSearchParams({
    quantity: String(quantity),
    startDate,
    endDate,
  });
  return apiFetch(`/listings/${encodeURIComponent(listingId)}/availability/check?${qs.toString()}`);
}