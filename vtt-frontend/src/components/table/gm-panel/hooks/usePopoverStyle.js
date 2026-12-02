// ── src/components/table/gm-panel/hooks/usePopoverStyle.js ───────
/**
 * usePopoverStyle — calcula posición fija para popovers laterales.
 * Garantiza que el popover no se salga de la pantalla vertical ni horizontalmente.
 */
export function usePopoverStyle() {
  const getStyle = (btnRef, popW = 244) => {
    if (!btnRef.current) return {};
    const r      = btnRef.current.getBoundingClientRect();
    const GAP    = 12;
    const MARGIN = 8;
    const MIN_H  = 300;

    const leftCandidate = r.right + GAP;
    const safeLeft = leftCandidate + popW > window.innerWidth - MARGIN
      ? r.left - GAP - popW
      : leftCandidate;

    const spaceBelow = window.innerHeight - r.top - MARGIN;
    const spaceAbove = r.bottom - MARGIN;

    let top, maxH;
    if (spaceBelow >= MIN_H) {
      top  = r.top;
      maxH = spaceBelow;
    } else if (spaceAbove >= MIN_H) {
      maxH = Math.min(spaceAbove, window.innerHeight - MARGIN * 2);
      top  = r.bottom - maxH;
    } else {
      top  = MARGIN;
      maxH = window.innerHeight - MARGIN * 2;
    }

    top = Math.max(MARGIN, top);

    return {
      '--pop-left':  `${safeLeft}px`,
      '--pop-top':   `${top}px`,
      '--pop-max-h': `${Math.max(maxH, MIN_H)}px`,
    };
  };

  return { getStyle };
}
