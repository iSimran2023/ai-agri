import apiClient from './apiClient';

const profileService = {
  getMe: () => apiClient.get('/auth/me').then((res) => res.data.data),
  changePassword: (data) => apiClient.put('/auth/change-password', data).then((res) => res.data),
};

export default profileService;
