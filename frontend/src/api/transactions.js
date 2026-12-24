import { apiFetch } from './client';

export function createTransaction(payload, userId) {
  return apiFetch('/transactions', { method: 'POST', body: payload, userId });
}