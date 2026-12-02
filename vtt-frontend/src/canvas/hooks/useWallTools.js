// ── src/canvas/hooks/useWallTools.js ──────────────────────────
import { useRef } from 'react';

export function useWallTools() {
  const wallDrawRef  = useRef(null);
  const wallEditRef  = useRef(null);
  const boxSelectRef = useRef(null);
  const boxDeleteRef = useRef(null);
  const openingRef   = useRef(null);

  return {
    wallDrawRef,
    wallEditRef,
    boxSelectRef,
    boxDeleteRef,
    openingRef,
  };
}
