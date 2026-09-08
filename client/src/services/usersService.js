import apiClient from './apiClient';

const usersService = {
  list: (params) => apiClient.get('/users', { params }).then((res) => res.data.data),
  create: (data) => apiClient.post('/users', data).then((res) => res.data.data),
  update: (id, data) => apiClient.put(`/users/${id}`, data).then((res) => res.data.data),
  remove: (id) => apiClient.delete(`/users/${id}`).then((res) => res.data),
};

export default usersService;
