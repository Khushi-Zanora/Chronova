import { api } from './api';

export const notificationService = {
  async list(unreadOnly = false) {
    const { data } = await api.get('/notifications', { params: { unreadOnly } });
    return data.data;
  },
  async scan() {
    const { data } = await api.post('/notifications/scan');
    return data.data;
  },
  async markRead(id) {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data.data.notification;
  },
  async markAllRead() {
    const { data } = await api.post('/notifications/read-all');
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/notifications/${id}`);
    return data;
  },
};
