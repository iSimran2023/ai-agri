import apiClient from './apiClient';

const SESSION_KEY = 'agri-predict-session';

const getStorage = (rememberMe) => (rememberMe ? localStorage : sessionStorage);

const authService = {
	login: async (email, password, rememberMe = false) => {
		const response = await apiClient.post('/auth/login', { email, password });
		const session = response.data.data;

		getStorage(rememberMe).setItem(SESSION_KEY, JSON.stringify(session));
		return session;
	},

	getSession: () => {
		const storedSession = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
		return storedSession ? JSON.parse(storedSession) : null;
	},

	logout: () => {
		localStorage.removeItem(SESSION_KEY);
		sessionStorage.removeItem(SESSION_KEY);
	},
};

export default authService;
