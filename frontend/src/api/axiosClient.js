// frontend/src/api/axiosClient.js
import axios from 'axios';

// Always make sure the base URL ends with /api
function buildBaseURL() {
  const env = import.meta.env.VITE_API_URL;
  if (!env) return '/api'; // Vite proxy handles it
  const clean = env.replace(/\/+$/, '');
  return clean.endsWith('/api') ? clean : `${clean}/api`;
}

const axiosClient = axios.create({
  baseURL: buildBaseURL(),
  headers: { 'Content-Type': 'application/json' },
});

// Attach auth token
axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem('token');
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error) {
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.message) return error.message;
  return 'Something went wrong. Please try again.';
}

export default axiosClient;