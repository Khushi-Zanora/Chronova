import { api } from './api';

export const calendarService = {
  async getEvents(startDate, endDate) {
    const { data } = await api.get('/calendar', {
      params: { startDate, endDate },
    });
    return data.data;
  },
};
