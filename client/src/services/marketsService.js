import apiClient from './apiClient';

const marketsService = {
  list: (params) => apiClient.get('/markets', { params: { limit: 200, ...params } }).then((res) => res.data.data.items),
  // Full paginated envelope ({ items, total, ... }) for server-side paging.
  page: (params) => apiClient.get('/markets', { params }).then((res) => res.data.data),
  get: (id) => apiClient.get(`/markets/${id}`).then((res) => res.data.data),
  create: (data) => apiClient.post('/markets', data).then((res) => res.data.data),
  update: (id, data) => apiClient.put(`/markets/${id}`, data).then((res) => res.data.data),
  remove: (id) => apiClient.delete(`/markets/${id}`).then((res) => res.data),
};

export default marketsService;
