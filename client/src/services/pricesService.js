import apiClient from './apiClient';

const pricesService = {
  list: (params) => apiClient.get('/prices', { params }).then((res) => res.data.data),
  create: (data) => apiClient.post('/prices', data).then((res) => res.data.data),
  update: (id, data) => apiClient.put(`/prices/${id}`, data).then((res) => res.data.data),
  remove: (id) => apiClient.delete(`/prices/${id}`).then((res) => res.data),
  uploadCsv: (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/prices/upload-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    }).then((res) => res.data.data);
  },
};

export default pricesService;
