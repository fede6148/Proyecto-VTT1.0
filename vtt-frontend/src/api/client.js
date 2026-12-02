// ── src/api/client.js ──────────────────────────────────────────
/**
 * Instancia de axios con interceptors para:
 *   - Adjuntar el access token en cada request
 *   - Renovar el token automáticamente si expira (401)
 *   - Redirigir al login si el refresh también falla
 *
 * Fix StrictMode (React 18): en desarrollo, React monta/desmonta/remonta
 * los componentes. Esto puede causar que dos requests lleguen con 401
 * simultáneamente. El interceptor maneja esto con una cola atómica.
 */

import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export const client = axios.create({
  baseURL:     BASE_URL,
  headers:     { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// ── Request interceptor: adjuntar access token ────────────────
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response interceptor: renovar token en 401 ───────────────
let isRefreshing = false;
let refreshQueue = []; // { resolve, reject }[]

const processQueue = (error, token = null) => {
  refreshQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(token)
  );
  refreshQueue = [];
};

client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    // No es 401 → propagar el error normalmente
    if (error.response?.status !== 401) {
      return Promise.reject(error);
    }

    // Es un 401 del endpoint de refresh → sesión expirada, no reintentar
    if (original.url?.includes('/auth/refresh')) {
      processQueue(error);
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      window.dispatchEvent(new CustomEvent('auth:logout'));
      return Promise.reject(error);
    }

    // Ya intentamos refrescar para este request → no reintentar
    if (original._retry) {
      return Promise.reject(error);
    }

    // Si ya hay un refresh en curso, encolar este request
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        refreshQueue.push({ resolve, reject });
      }).then((token) => {
        original.headers.Authorization = `Bearer ${token}`;
        original._retry = true; // marcar para no reintentar si vuelve a fallar
        return client(original);
      }).catch((err) => Promise.reject(err));
    }

    // Iniciar el refresh
    original._retry = true;
    isRefreshing    = true;

    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) throw new Error('No refresh token available');

      const { data } = await client.post('/auth/refresh', { refreshToken });

      const newToken = data.accessToken;
      localStorage.setItem('accessToken',  newToken);
      localStorage.setItem('refreshToken', data.refreshToken);

      // Actualizar el default para requests futuros
      client.defaults.headers.common.Authorization = `Bearer ${newToken}`;
      original.headers.Authorization               = `Bearer ${newToken}`;

      // Notificar al socket para que se reconecte con el nuevo token
      window.dispatchEvent(new CustomEvent('auth:token_refreshed', {
        detail: { accessToken: newToken },
      }));

      processQueue(null, newToken);
      return client(original);
    } catch (err) {
      processQueue(err);
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      window.dispatchEvent(new CustomEvent('auth:logout'));
      return Promise.reject(err);
    } finally {
      isRefreshing = false;
    }
  }
);
