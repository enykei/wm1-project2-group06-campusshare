import { apiFetch } from './client';

export function createTransaction(payload, userId) {
  return apiFetch('/transactions', { method: 'POST', body: payload, userId });
}

export function fetchTransactions(userId, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  });
  const query = qs.toString();
  return apiFetch('/transactions' + (query ? '?' + query : ''), { userId });
}

export function fetchTransactionById(id, userId) {
  return apiFetch('/transactions/' + encodeURIComponent(id), { userId });
}

export function updateTransactionStatus(id, status, userId, reason) {
  const body = { status };
  if (reason) body.reason = reason;
  return apiFetch('/transactions/' + encodeURIComponent(id) + '/status', {
    method: 'PATCH',
    userId,
    body,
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