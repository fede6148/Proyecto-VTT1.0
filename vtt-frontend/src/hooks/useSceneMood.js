// ── src/hooks/useSceneMood.js ──────────────────────────────────
/**
 * useSceneMood — ambiente visual de la escena (independiente del UI theme).
 *
 * Aplica data-mood en <html>.
 * Persiste en localStorage.
 * El renderer lee las variables --mood-* para teñir el canvas.
 */

import { useState, useCallback, useEffect } from 'react';

export const MOODS = [
  {
    id:          'normal',
    label:       'Normal',
    icon:        '☀️',
    description: 'Sin filtro de ambiente',
    tint:        'rgba(0,0,0,0)',
    shadowColor: 'rgba(0,0,0,0.85)',
    fogColor:    'rgba(0,0,0,0.92)',
    ambientRgb:  null,
  },
  {
    id:          'dungeon',
    label:       'Dungeon',
    icon:        '🪨',
    description: 'Piedra fría · Sombras profundas',
    tint:        'rgba(20,10,5,0.18)',
    shadowColor: 'rgba(8,4,2,0.92)',
    fogColor:    'rgba(10,5,2,0.95)',
    ambientRgb:  '60,30,10',
  },
  {
    id:          'forest',
    label:       'Bosque',
    icon:        '🌿',
    description: 'Verde húmedo · Luz filtrada',
    tint:        'rgba(5,20,5,0.15)',
    shadowColor: 'rgba(2,12,4,0.90)',
    fogColor:    'rgba(4,14,6,0.93)',
    ambientRgb:  '10,40,15',
  },
  {
    id:          'hell',
    label:       'Infierno',
    icon:        '🔥',
    description: 'Rojo ardiente · Brasas y ceniza',
    tint:        'rgba(40,5,0,0.22)',
    shadowColor: 'rgba(20,2,0,0.93)',
    fogColor:    'rgba(25,3,0,0.94)',
    ambientRgb:  '80,15,0',
  },
  {
    id:          'ice',
    label:       'Hielo',
    icon:        '❄️',
    description: 'Azul glaciar · Frío eterno',
    tint:        'rgba(0,15,35,0.18)',
    shadowColor: 'rgba(0,8,22,0.91)',
    fogColor:    'rgba(0,10,28,0.93)',
    ambientRgb:  '0,20,60',
  },
];

const STORAGE_KEY  = 'vtt-scene-mood';
const DEFAULT_MOOD = 'normal';

export const initMood = () => {
  const saved = localStorage.getItem(STORAGE_KEY) ?? DEFAULT_MOOD;
  const valid = MOODS.find(m => m.id === saved) ? saved : DEFAULT_MOOD;
  document.documentElement.setAttribute('data-mood', valid);
  return valid;
};

export const useSceneMood = () => {
  const [mood, setMoodState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? DEFAULT_MOOD;
    return MOODS.find(m => m.id === saved) ? saved : DEFAULT_MOOD;
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-mood', mood);
  }, [mood]);

  const setMood = useCallback((id) => {
    const valid = MOODS.find(m => m.id === id);
    if (!valid) return;
    document.documentElement.setAttribute('data-mood', id);
    localStorage.setItem(STORAGE_KEY, id);
    setMoodState(id);
  }, []);

  const currentMood = MOODS.find(m => m.id === mood) ?? MOODS[0];

  return { mood, setMood, moods: MOODS, currentMood };
};
