import apiClient from './apiClient';

const cropsService = {
  list: (params) => apiClient.get('/crops', { params }).then((res) => res.data.data),
  get: (id) => apiClient.get(`/crops/${id}`).then((res) => res.data.data),
  create: (data) => apiClient.post('/crops', data).then((res) => res.data.data),
  update: (id, data) => apiClient.put(`/crops/${id}`, data).then((res) => res.data.data),
  remove: (id) => apiClient.delete(`/crops/${id}`).then((res) => res.data),
};

export default cropsService;
