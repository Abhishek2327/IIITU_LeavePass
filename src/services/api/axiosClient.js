import axios from 'axios';

/**
 * Production-ready Axios instance configured for Express REST backend.
 * In development without backend, mock API services simulate responses.
 */
const API_BASE_URL = import.meta.env.VITE_API_URL
  || (import.meta.env.PROD ? '' : 'http://localhost:5001/api');

if (import.meta.env.PROD && !API_BASE_URL) {
  throw new Error('VITE_API_URL is required in production builds.');
}

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Request Interceptor: Attach Auth Token if available
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('lam_auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Global Error and 401 handling
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      if (!isLoginRequest) {
        // Expired or invalid token on a protected route: purge session
        localStorage.removeItem('lam_auth_token');
        localStorage.removeItem('lam_current_user');
        window.dispatchEvent(new Event('lam_auth_expired'));
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
