// ── src/hooks/useTheme.js ──────────────────────────────────────
/**
 * useTheme — gestión global del tema visual del VTT.
 *
 * Aplica el tema escribiendo data-theme en <html>.
 * Persiste la elección en localStorage.
 * Se puede usar desde cualquier componente.
 *
 * Uso:
 *   const { theme, setTheme, themes } = useTheme();
 */

import { useState, useEffect, useCallback } from 'react';

// ─── Definición de temas disponibles ─────────────────────────
export const THEMES = [
  {
    id:          'obsidian-gold',
    label:       'Obsidiana',
    description: 'Negro profundo · Dorado elegante',
    preview:     { bg: '#0d0d0d', accent: '#c9a34a', surface: '#171717' },
  },
  {
    id:          'purple-gold',
    label:       'Arcano',
    description: 'Púrpura oscuro · Dorado mágico',
    preview:     { bg: '#0e0916', accent: '#d4af37', surface: '#160d22' },
  },
  {
    id:          'light-arcane',
    label:       'Claro',
    description: 'Blanco · Púrpura moderno',
    preview:     { bg: '#f0eff5', accent: '#7c3aed', surface: '#ffffff' },
  },
];

const STORAGE_KEY = 'vtt-theme';
const DEFAULT_THEME = 'obsidian-gold';

// ─── Inicialización sincrónica (antes del primer render) ──────
// Se llama desde main.jsx para evitar el flash de tema incorrecto.
export const initTheme = () => {
  const saved = localStorage.getItem(STORAGE_KEY) ?? DEFAULT_THEME;
  const valid = THEMES.find(t => t.id === saved) ? saved : DEFAULT_THEME;
  document.documentElement.setAttribute('data-theme', valid);
  return valid;
};

// ─── Hook ─────────────────────────────────────────────────────
export const useTheme = () => {
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? DEFAULT_THEME;
    return THEMES.find(t => t.id === saved) ? saved : DEFAULT_THEME;
  });

  // Sincronizar al montar (por si initTheme no se llamó)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const setTheme = useCallback((themeId) => {
    const valid = THEMES.find(t => t.id === themeId);
    if (!valid) return;

    document.documentElement.setAttribute('data-theme', themeId);
    localStorage.setItem(STORAGE_KEY, themeId);
    setThemeState(themeId);
  }, []);

  const currentTheme = THEMES.find(t => t.id === theme) ?? THEMES[0];

  return {
    theme,           // id del tema activo
    setTheme,        // (themeId) => void
    themes: THEMES,  // lista completa
    currentTheme,    // objeto completo del tema activo
  };
};
