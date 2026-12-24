import { apiFetch } from './client';

export function createTransaction(payload, userId) {
  return apiFetch('/transactions', { method: 'POST', body: payload, userId });
}
export function fetchTransactions(userId, role, page) {
  const query = new URLSearchParams({ role, page, limit: 10 });
  return apiFetch('/transactions?' + query, { userId });
}

export function fetchTransactionById(id, userId) {
  return apiFetch('/transactions/' + encodeURIComponent(id), { userId });
}
