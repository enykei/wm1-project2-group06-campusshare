const API_BASE = 'http://localhost:3001/api';

export async function apiFetch(path, { method = 'GET', body, userId, headers = {} } = {}) {
  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (userId) {
    requestHeaders['X-User-Id'] = userId;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const err = await response.json();
            const apiMessage = err?.error?.message ?? err?.message;
            if (typeof apiMessage === 'string') message = apiMessage;
    } catch {
      // ignore parse failure
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null;
  return response.json();
}