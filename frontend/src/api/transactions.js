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

export function updateTransactionStatus(id, status, userId) {
  return apiFetch('/transactions/' + encodeURIComponent(id) + '/status', {
    method: 'PATCH', userId, body: { status }
  });
}
