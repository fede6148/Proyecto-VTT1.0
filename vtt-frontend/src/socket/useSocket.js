// ── src/socket/useSocket.js ────────────────────────────────────
import { useEffect, useRef } from 'react';
import { getSocket }         from './socket';

/**
 * Registra un listener para un único evento de socket.
 * Usa un ref para que el handler siempre sea fresco sin re-registrar.
 * Se re-registra automáticamente en cada reconexión o cambio de socket.
 */
export const useSocket = (event, handler) => {
  const handlerRef = useRef(handler);
  useEffect(() => { handlerRef.current = handler; });

  useEffect(() => {
    if (!event) return;

    const stableHandler = (...args) => handlerRef.current(...args);
    let currentSocket = null;

    const register = (s) => {
      if (!s) return;
      s.off(event, stableHandler);
      s.on(event, stableHandler);
      s.off('connect', onReconnect);
      s.on('connect',  onReconnect);
    };

    const onReconnect = () => {
      const s = getSocket();
      if (s) register(s);
    };

    // Polling: detecta si el socket fue recreado y re-registra
    const interval = setInterval(() => {
      const s = getSocket();
      if (s && s !== currentSocket) {
        currentSocket = s;
        register(s);
      }
    }, 500);

    // Registrar inmediatamente si ya hay socket
    const s = getSocket();
    if (s) {
      currentSocket = s;
      register(s);
    }

    return () => {
      clearInterval(interval);
      const s = getSocket();
      if (s) {
        s.off(event, stableHandler);
        s.off('connect', onReconnect);
      }
    };
  }, [event]); // eslint-disable-line react-hooks/exhaustive-deps
};

/**
 * Registra múltiples listeners de forma estable.
 * Re-registra automáticamente si el socket es recreado (connectSocket crea
 * un nuevo objeto cada vez que reconecta con un token nuevo).
 */
export const useSockets = (handlers) => {
  const handlersRef = useRef(handlers);
  useEffect(() => { handlersRef.current = handlers; });

  useEffect(() => {
    // Wrappers estables — se crean una vez y delegan al ref
    const stableHandlers = {};
    Object.keys(handlers).forEach((event) => {
      stableHandlers[event] = (...args) => handlersRef.current[event]?.(...args);
    });

    let currentSocket = null;

    const registerAll = (s) => {
      if (!s) return;
      // Limpiar primero para evitar duplicados
      Object.entries(stableHandlers).forEach(([event, handler]) => {
        s.off(event, handler);
        s.on(event, handler);
      });
      // Re-registrar en reconexión del mismo socket
      s.off('connect', onReconnect);
      s.on('connect',  onReconnect);
    };

    const onReconnect = () => {
      const s = getSocket();
      if (s) registerAll(s);
    };

    // Polling: detecta si connectSocket() creó un nuevo socket y re-registra
    const interval = setInterval(() => {
      const s = getSocket();
      if (s && s !== currentSocket) {
        currentSocket = s;
        registerAll(s);
      }
    }, 500);

    // Registrar inmediatamente si ya hay socket
    const s = getSocket();
    if (s) {
      currentSocket = s;
      registerAll(s);
    }

    return () => {
      clearInterval(interval);
      const s = getSocket();
      if (!s) return;
      Object.entries(stableHandlers).forEach(([event, handler]) => {
        s.off(event, handler);
      });
      s.off('connect', onReconnect);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
};