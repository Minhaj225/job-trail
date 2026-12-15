import api from './client.js';

// The response interceptor returns the envelope, so `.data` is the payload.

export async function registerRequest(name, email, password) {
  return (await api.post('/auth/register', { name, email, password })).data;
}

export async function loginRequest(email, password) {
  return (await api.post('/auth/login', { email, password })).data;
}

export async function logoutRequest() {
  await api.post('/auth/logout');
}

export async function logoutAllRequest() {
  await api.post('/auth/logout-all');
}
