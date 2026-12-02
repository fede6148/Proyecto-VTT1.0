// ── src/components/table/topbar/AppearanceTool.jsx ───────────
import { useState, useRef, useCallback } from 'react';
import ThemeSelector from '@/components/ui/ThemeSelector';
import { useClickOutside } from './useClickOutside';
import styles from '../Toolbar.module.css';

export function AppearanceTool({ isGM }) {
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const appearanceRef = useRef(null);

  useClickOutside(appearanceRef, useCallback(() => setAppearanceOpen(false), []));

  return (
    <div ref={appearanceRef} style={{ position: 'relative', marginLeft: 'auto' }}>
      <button
        className={`${styles.tool} ${appearanceOpen ? styles.toolActive : ''}`}
        onClick={() => setAppearanceOpen(o => !o)}
        title="Tema e ambiente de escena"
      >
        <span className={styles.toolIcon}>🎨</span>
        <span className={styles.toolLabel}>Apariencia</span>
      </button>

      {appearanceOpen && (
        <div className={styles.dropdown} style={{ right: 0, left: 'auto', minWidth: 260 }}>
          <ThemeSelector
            onClose={() => setAppearanceOpen(false)}
            showMood={isGM}
          />
        </div>
      )}
    </div>
  );
}
