// ── src/socket/socket.js ───────────────────────────────────────
import { io } from 'socket.io-client';

const WS_URL          = import.meta.env.VITE_WS_URL ?? '/';
const JOIN_TIMEOUT_MS = 8000;

let socket = null;

export const getSocket = () => socket;

export const connectSocket = (accessToken) => {
  // Ya conectado con el mismo socket → no hacer nada
  if (socket?.connected) return socket;

  // Existe pero desconectado → limpiar completamente antes de recrear
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  socket = io(WS_URL, {
    auth:                 { token: accessToken },
    transports:           ['websocket'],
    reconnection:         true,
    reconnectionDelay:    1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 10,
  });

  socket.on('connect',       () => console.log('[WS] Conectado:', socket.id));
  socket.on('disconnect',    (r) => console.log('[WS] Desconectado:', r));
  socket.on('connect_error', (e) => console.warn('[WS] Error de conexión:', e.message));

  // Si el token se renueva durante la sesión, reconectar con el nuevo
  window.addEventListener('auth:token_refreshed', (e) => {
    if (socket) {
      socket.auth.token = e.detail.accessToken;
      socket.disconnect().connect();
    }
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
};

/**
 * Retorna una Promise que resuelve cuando el servidor confirma el join (ACK).
 * - Si el socket está conectado: emite y espera ACK.
 * - Si no está conectado: espera el evento 'connect' primero, luego emite.
 * - Tiene doble timeout para no colgar la UI.
 *
 * FIX: la versión anterior no retornaba Promise en la rama fire-and-forget,
 * lo que hacía que TablePage continuara antes de que el join fuera confirmado,
 * disparando emitMapSync/emitChatHistory antes de estar en la sala.
 */
export const joinCampaign = (campaignId) => {
  return new Promise((resolve) => {
    if (!socket) {
      console.warn('[WS] joinCampaign: socket no inicializado');
      resolve();
      return;
    }

    const doJoin = () => {
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        console.warn('[WS] joinCampaign: timeout esperando ACK del servidor');
        resolve();
      }, JOIN_TIMEOUT_MS);

      socket.emit('join:campaign', campaignId, () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        console.log('[WS] join:campaign confirmado por el servidor');
        resolve();
      });
    };

    if (socket.connected) {
      doJoin();
    } else {
      // Esperar a que conecte, con timeout propio
      const connectTimer = setTimeout(() => {
        socket.off('connect', onConnect);
        console.warn('[WS] joinCampaign: timeout esperando connect');
        resolve();
      }, JOIN_TIMEOUT_MS);

      const onConnect = () => {
        clearTimeout(connectTimer);
        doJoin();
      };

      socket.once('connect', onConnect);
    }
  });
};

export const leaveCampaign = (campaignId) => {
  socket?.emit('leave:campaign', campaignId);
};
