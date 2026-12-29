import { api } from './api';

export const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    return data.data;
  },
  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data.data;
  },
  async refresh() {
    const { data } = await api.post('/auth/refresh');
    return data.data;
  },
  async logout() {
    const { data } = await api.post('/auth/logout');
    return data;
  },
  async me() {
    const { data } = await api.get('/auth/me');
    return data.data;
  },
  async updateProfile(payload) {
    const { data } = await api.patch('/auth/profile', payload);
    return data.data;
  },
  async updatePreferences(payload) {
    const { data } = await api.patch('/auth/preferences', payload);
    return data.data;
  },
  async changePassword(payload) {
    const { data } = await api.patch('/auth/password', payload);
    return data;
  },
};
