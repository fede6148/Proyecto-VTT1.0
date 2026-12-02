// ── src/canvas/hooks/useRegionTools.js ────────────────────────
import { useRef } from 'react';

export function useRegionTools() {
  const regionDrawRef = useRef(null);
  const regionPolyRef = useRef([]);

  return {
    regionDrawRef,
    regionPolyRef,
  };
}
