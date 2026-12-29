import { api } from './api';

export const taskService = {
  async list(params = {}) {
    const { data } = await api.get('/tasks', { params });
    return data.data.tasks;
  },
  async getOne(id) {
    const { data } = await api.get(`/tasks/${id}`);
    return data.data.task;
  },
  async create(payload) {
    const { data } = await api.post('/tasks', payload);
    return data.data.task;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/tasks/${id}`, payload);
    return data.data.task;
  },
  async complete(id) {
    const { data } = await api.post(`/tasks/${id}/complete`);
    return data.data.task;
  },
  async reopen(id) {
    const { data } = await api.post(`/tasks/${id}/reopen`);
    return data.data.task;
  },
  async remove(id) {
    const { data } = await api.delete(`/tasks/${id}`);
    return data;
  },
  async addSubtask(taskId, title) {
    const { data } = await api.post(`/tasks/${taskId}/subtasks`, { title });
    return data.data.task;
  },
  async updateSubtask(taskId, subtaskId, payload) {
    const { data } = await api.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, payload);
    return data.data.task;
  },
  async deleteSubtask(taskId, subtaskId) {
    const { data } = await api.delete(`/tasks/${taskId}/subtasks/${subtaskId}`);
    return data.data.task;
  },
};
