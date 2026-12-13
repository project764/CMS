import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

let accessToken = localStorage.getItem('hr_access_token') || '';

export function setAccessToken(token) {
  accessToken = token || '';
  if (token) localStorage.setItem('hr_access_token', token);
  else localStorage.removeItem('hr_access_token');
}

export function getAccessToken() {
  return accessToken;
}

export async function downloadWithAuth(path, filename) {
  const res = await api.get(path.replace(/^\/api\/v1/, ''), { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original?._retry &&
      !original?.url?.includes('/auth/login') &&
      !original?.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      try {
        refreshPromise =
          refreshPromise ||
          axios.post(`${API_BASE}/auth/refresh`, {}, { withCredentials: true }).finally(() => {
            refreshPromise = null;
          });
        const res = await refreshPromise;
        const newToken = res.data?.data?.accessToken;
        if (newToken) {
          setAccessToken(newToken);
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        }
      } catch {
        setAccessToken('');
      }
    }
    return Promise.reject(error);
  }
);
