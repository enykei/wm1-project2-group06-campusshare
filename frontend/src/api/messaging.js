import { apiFetch } from './client';

const path = (conversationId) => `/conversations/${encodeURIComponent(conversationId)}`;

export function fetchConversations(userId) {
  return apiFetch('/conversations?limit=100', { userId });
}

export function createConversation(payload, userId) {
  return apiFetch('/conversations', { method: 'POST', body: payload, userId });
}

export function fetchMessages(conversationId, userId) {
  return apiFetch(`${path(conversationId)}/messages?limit=100`, { userId });
}

export function sendMessage(conversationId, body, userId) {
  return apiFetch(`${path(conversationId)}/messages`, { method: 'POST', body: { body }, userId });
}

export function markConversationRead(conversationId, userId) {
  return apiFetch(`${path(conversationId)}/read`, { method: 'PATCH', userId });
}