import { api } from './api';

export const habitService = {
  async list(days = 14) {
    const { data } = await api.get('/habits', { params: { days } });
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/habits', payload);
    return data.data.habit;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/habits/${id}`, payload);
    return data.data.habit;
  },
  async remove(id) {
    const { data } = await api.delete(`/habits/${id}`);
    return data;
  },
  async toggle(id, payload = {}) {
    const { data } = await api.post(`/habits/${id}/toggle`, payload);
    return data.data;
  },
};
