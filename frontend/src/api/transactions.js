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

export async function fetchAllTransactions(userId, params = {}) {
  const limit = params.limit ?? 100;
  let page = 1;
  let totalPages = 1;
  let all = [];

  while (page <= totalPages) {
    const res = await fetchTransactions(userId, { ...params, page, limit });
    const rows = Array.isArray(res) ? res : res?.data ?? [];
    all = all.concat(rows);

    const pagination = res?.pagination;
    totalPages = pagination?.totalPages ?? 1;
    if (!pagination?.hasNextPage) break;
    page += 1;
  }

  return all;
}