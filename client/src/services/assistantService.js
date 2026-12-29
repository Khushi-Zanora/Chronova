import { api } from './api';

export const assistantService = {
  async getStatus() {
    const { data } = await api.get('/assistant/status');
    return data.data;
  },
  async generate(payload) {
    const { data } = await api.post('/assistant/generate', payload);
    return data.data.recommendation;
  },
  async edit(id, payload) {
    const { data } = await api.patch(`/assistant/recommendations/${id}`, payload);
    return data.data.recommendation;
  },
  async reject(id) {
    const { data } = await api.post(`/assistant/recommendations/${id}/reject`);
    return data.data.recommendation;
  },
  async apply(id, changes = []) {
    const { data } = await api.post(`/assistant/recommendations/${id}/apply`, { changes });
    return data.data;
  },
};
