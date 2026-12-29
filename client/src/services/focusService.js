import { api } from './api';

export const focusService = {
  async getOverview() {
    const { data } = await api.get('/focus');
    return data.data;
  },
  async start(payload) {
    const { data } = await api.post('/focus/start', payload);
    return data.data.session;
  },
  async pause(id) {
    const { data } = await api.post(`/focus/${id}/pause`);
    return data.data.session;
  },
  async resume(id) {
    const { data } = await api.post(`/focus/${id}/resume`);
    return data.data.session;
  },
  async finish(id, payload = {}) {
    const { data } = await api.post(`/focus/${id}/finish`, payload);
    return data.data.session;
  },
  async cancel(id) {
    const { data } = await api.post(`/focus/${id}/cancel`);
    return data.data.session;
  },
  async assign(id, payload) {
    const { data } = await api.patch(`/focus/${id}/assign`, payload);
    return data.data.session;
  },
  async logManual(payload) {
    const { data } = await api.post('/focus/manual', payload);
    return data.data.session;
  },
  async remove(id) {
    const { data } = await api.delete(`/focus/${id}`);
    return data;
  },
};
