import axios from 'axios';
import { apiBaseUrl } from './apiUrl';

// The "Remember me" choice decides where the session is stored:
//  - checked  -> localStorage (survives browser restarts)
//  - unchecked -> sessionStorage (cleared when the tab closes)
const REMEMBER_KEY = 'sh_remember_me';

const authStorage = () =>
  localStorage.getItem(REMEMBER_KEY) === '0' ? sessionStorage : localStorage;

export const getStoredToken = () => localStorage.getItem('token') || sessionStorage.getItem('token');

export const getStoredUser = () => {
  const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveSession = ({ token, user, remember }) => {
  localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
  const target = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  other.removeItem('token');
  other.removeItem('user');
  target.setItem('token', token);
  if (user) target.setItem('user', JSON.stringify(user));
};

export const saveStoredUser = (user) => {
  const target = authStorage();
  if (user) target.setItem('user', JSON.stringify(user));
  else target.removeItem('user');
};

export const clearSession = () => {
  [localStorage, sessionStorage].forEach((storage) => {
    storage.removeItem('token');
    storage.removeItem('user');
  });
};

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Crucial: When sending FormData, remove default Content-Type header so Axios / browser sets multipart/form-data with the correct boundary
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // If unauthenticated or token expired, clear the saved session
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register') {
        clearSession();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
