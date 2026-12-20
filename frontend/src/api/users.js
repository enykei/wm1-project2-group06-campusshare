import { apiFetch } from './client';

export async function fetchUsers() {
  const users = [];
  for (let page = 1; ; page++) {
    const result = await apiFetch('/users?page=' + page);
    users.push(...result.data);
    if (!result.pagination?.hasNextPage) return users;
  }
}

export async function fetchUserById(id) {
  const { data } = await apiFetch('/users/' + encodeURIComponent(id));
  return data;
}

export async function updateUser(userId, updates) {
  const { data } = await apiFetch('/users/me', {
    method: 'PATCH', userId, body: updates,
  });
  return data;
}
