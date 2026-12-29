import { api } from './api';

export const projectService = {
  async list() {
    const { data } = await api.get('/projects');
    return data.data.projects;
  },
  async create(payload) {
    const { data } = await api.post('/projects', payload);
    return data.data.project;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/projects/${id}`, payload);
    return data.data.project;
  },
  async remove(id) {
    const { data } = await api.delete(`/projects/${id}`);
    return data;
  },
};
