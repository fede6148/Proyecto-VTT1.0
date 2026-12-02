// ── src/canvas/hooks/useCanvasLoop.js ────────────────────────

import { useEffect, useRef } from 'react';

export function useCanvasLoop(renderFn) {
  const frameRef = useRef(null);

  useEffect(() => {
    const loop = () => {
      renderFn();
      frameRef.current = requestAnimationFrame(loop);
    };

    frameRef.current = requestAnimationFrame(loop);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [renderFn]);

  return frameRef;
}