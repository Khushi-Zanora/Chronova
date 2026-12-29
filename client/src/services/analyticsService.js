import { api } from './api';

export const analyticsService = {
  async getOverview(params = {}) {
    const { data } = await api.get('/analytics', { params });
    return data.data;
  },
  async downloadCsv(type = 'tasks') {
    const response = await api.get('/analytics/export', {
      params: { type },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `chronova-${type}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
