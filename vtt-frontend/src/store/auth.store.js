// ── src/store/auth.store.js ────────────────────────────────────
import { create }                           from 'zustand';
import { authApi }                          from '@/api/auth.api';
import { connectSocket, disconnectSocket }  from '@/socket/socket';

export const useAuthStore = create((set, get) => ({
  user:        null,
  accessToken: localStorage.getItem('accessToken'),
  authReady:   false,
  isLoading:   false,
  error:       null,

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await authApi.login({ email, password });
      localStorage.setItem('accessToken',  data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      set({ user: data.user, accessToken: data.accessToken, isLoading: false });
      // Conectar socket DESPUÉS de actualizar el estado
      connectSocket(data.accessToken);
    } catch (err) {
      set({ error: err.response?.data?.error ?? 'Login failed', isLoading: false });
      throw err;
    }
  },

  register: async (username, email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await authApi.register({ username, email, password });
      localStorage.setItem('accessToken',  data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      set({ user: data.user, accessToken: data.accessToken, isLoading: false });
      connectSocket(data.accessToken);
    } catch (err) {
      set({ error: err.response?.data?.error ?? 'Register failed', isLoading: false });
      throw err;
    }
  },

logout: async ({ silent = false } = {}) => {
  if (!silent) {
    try {
      await authApi.logout();
    } catch (_err) {
      /* logout best-effort */
    }
  }

  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  disconnectSocket();
 
  set({
    user: null,
    accessToken: null,
    authReady: true,
    isLoading: false,
  });
},

  /**
   * Se llama al iniciar la app (App.jsx).
   * FIX: antes llamaba connectSocket incluso cuando authApi.me() fallaba
   * con 401 (token vencido), dejando el socket con un token inválido.
   * Ahora solo conecta si la validación fue exitosa.
   */
loadMe: async () => {
  const token = localStorage.getItem('accessToken');

  if (!token) {
    set({ authReady: true });
    return;
  }

  set({ isLoading: true });

  try {
    const { data } = await authApi.me();
    const currentToken = localStorage.getItem('accessToken');

    set({
      user: data.user,
      accessToken: currentToken,
      isLoading: false,
      authReady: true,
    });

    connectSocket(currentToken);
  } catch (err) {
    console.error('[LOADME ERROR]', {
      status: err?.response?.status,
      data: err?.response?.data,
      url: err?.config?.url,
      message: err?.message,
    });

    console.warn('[Auth] Token inválido o expirado, cerrando sesión');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    disconnectSocket();

    set({
      user: null,
      accessToken: null,
      isLoading: false,
      authReady: true,
    });
  }
},

  clearError: () => set({ error: null }),
}));

// ── Escuchar eventos del interceptor de axios ─────────────────
window.addEventListener('auth:token_refreshed', (e) => {
  const { accessToken } = e.detail;
  useAuthStore.setState({ accessToken });
  // Reconectar socket con el token nuevo
  connectSocket(accessToken);
});

window.addEventListener('auth:logout', () => {
  useAuthStore.getState().logout({ silent: true });
});
