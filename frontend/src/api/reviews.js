import { apiFetch } from './client';

export function fetchReviewsByListing(listingId) {
  return apiFetch(`/reviews?listingId=${encodeURIComponent(listingId)}`);
}