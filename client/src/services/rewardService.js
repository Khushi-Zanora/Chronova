import { api } from './api';

export const rewardService = {
  async getOverview() {
    const { data } = await api.get('/rewards');
    return data.data;
  },
  async createItem(payload) {
    const { data } = await api.post('/rewards/shop', payload);
    return data.data.reward;
  },
  async updateItem(id, payload) {
    const { data } = await api.patch(`/rewards/shop/${id}`, payload);
    return data.data.reward;
  },
  async deleteItem(id) {
    const { data } = await api.delete(`/rewards/shop/${id}`);
    return data;
  },
  async redeemItem(id) {
    const { data } = await api.post(`/rewards/shop/${id}/redeem`);
    return data.data;
  },
  async updateRates(payload) {
    const { data } = await api.patch('/rewards/rates', payload);
    return data.data.rewardRates;
  },
};
