import api from './client.js';

/** Lists applications. Returns the full envelope: `{ data: [...], meta }`. */
export function listApplications(params) {
  return api.get('/applications', { params });
}

export async function getStats() {
  return (await api.get('/applications/stats')).data;
}

export async function getApplication(id) {
  return (await api.get(`/applications/${id}`)).data;
}

export async function createApplication(body) {
  return (await api.post('/applications', body)).data;
}

export async function updateApplication(id, body) {
  return (await api.patch(`/applications/${id}`, body)).data;
}

export async function updateStatus(id, status) {
  return (await api.patch(`/applications/${id}/status`, { status })).data;
}

export async function deleteApplication(id) {
  await api.delete(`/applications/${id}`);
}
