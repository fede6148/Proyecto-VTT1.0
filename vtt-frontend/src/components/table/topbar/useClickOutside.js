// ── src/components/table/topbar/useClickOutside.js ───────────
import { useEffect } from 'react';

export function useClickOutside(ref, onClose) {
  useEffect(() => {
    if (!ref) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onClose]);
}
