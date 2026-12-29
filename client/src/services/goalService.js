import { api } from './api';

export const goalService = {
  async list() {
    const { data } = await api.get('/goals');
    return data.data.goals;
  },
  async create(payload) {
    const { data } = await api.post('/goals', payload);
    return data.data.goal;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/goals/${id}`, payload);
    return data.data.goal;
  },
  async remove(id) {
    const { data } = await api.delete(`/goals/${id}`);
    return data;
  },
  async addMilestone(goalId, payload) {
    const { data } = await api.post(`/goals/${goalId}/milestones`, payload);
    return data.data.goal;
  },
  async updateMilestone(goalId, milestoneId, payload) {
    const { data } = await api.patch(`/goals/${goalId}/milestones/${milestoneId}`, payload);
    return data.data.goal;
  },
  async deleteMilestone(goalId, milestoneId) {
    const { data } = await api.delete(`/goals/${goalId}/milestones/${milestoneId}`);
    return data.data.goal;
  },
};
