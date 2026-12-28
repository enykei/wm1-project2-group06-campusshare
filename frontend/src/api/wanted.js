import { apiFetch } from './client';

export function fetchWantedRequests(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  });
  const query = qs.toString();
  return apiFetch(`/wanted${query ? `?${query}` : ''}`);
}

export function fetchWantedById(id) {
  return apiFetch(`/wanted/${encodeURIComponent(id)}`);
}

export function createWantedRequest(payload, userId) {
  return apiFetch('/wanted', { method: 'POST', body: payload, userId });
}

export function updateWantedRequest(id, payload, userId) {
  return apiFetch(`/wanted/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload, userId });
}

export function submitWantedResponse(id, payload, userId) {
  return apiFetch(`/wanted/${encodeURIComponent(id)}/responses`, {
    method: 'POST',
    body: payload,
    userId,
  });
}

export function acceptWantedResponse(requestId, responseId, userId) {
  return apiFetch(
    `/wanted/${encodeURIComponent(requestId)}/responses/${encodeURIComponent(responseId)}/accept`,
    { method: 'POST', userId }
  );
}