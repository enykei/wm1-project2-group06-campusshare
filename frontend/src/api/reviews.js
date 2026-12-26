import { apiFetch } from './client';

export async function fetchReviewsByListing(listingId) {
  const data = [];
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({ listingId, page });
    const result = await apiFetch('/reviews?' + query);
    data.push(...result.data);
    if (!result.pagination?.hasNextPage) return { data };
  }
}

export function fetchReviewsByTransaction(transactionId, userId) {
  return apiFetch('/reviews?transactionId=' + encodeURIComponent(transactionId), { userId });
}

export function createReview(payload, userId) {
  return apiFetch('/reviews', { method: 'POST', body: payload, userId });
}

export function updateReview(id, payload, userId) {
  return apiFetch('/reviews/' + encodeURIComponent(id), { method: 'PATCH', body: payload, userId });
}
