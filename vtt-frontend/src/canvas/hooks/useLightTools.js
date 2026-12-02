// ── src/canvas/hooks/useLightTools.js ─────────────────────────
import { useRef } from 'react';

export function useLightTools() {
  const lightDragRef = useRef(null);

  return {
    lightDragRef,
  };
}
