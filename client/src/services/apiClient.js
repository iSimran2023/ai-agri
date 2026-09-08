import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const storedSession = localStorage.getItem('agri-predict-session') || sessionStorage.getItem('agri-predict-session');

  if (storedSession) {
    try {
      const { token } = JSON.parse(storedSession);
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } catch {
      localStorage.removeItem('agri-predict-session');
      sessionStorage.removeItem('agri-predict-session');
    }
  }

  return config;
});

export default apiClient;
