// ── src/components/ui/ThemeSelector.jsx ───────────────────────
/**
 * ThemeSelector — panel combinado:
 *   • Tema de UI  (data-theme): Obsidian / Arcano / Claro
 *   • Mood de escena (data-mood): Normal / Dungeon / Forest / Hell / Ice
 *
 * Props:
 *   onClose?: () => void
 */

import { useTheme }     from '../../hooks/useTheme';
import { useSceneMood } from '../../hooks/useSceneMood';
import styles           from './ThemeSelector.module.css';

export default function ThemeSelector({ onClose, showMood = false }) {
  const { theme, setTheme, themes }   = useTheme();
  const { mood,  setMood,  moods }    = useSceneMood();

  return (
    <div className={styles.container}>

      {/* ── Header ── */}
      <div className={styles.header}>
        <span className={styles.title}>Apariencia</span>
        {onClose && (
          <button className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">✕</button>
        )}
      </div>

      {/* ── Sección UI Theme ── */}
      <div className={styles.section}>
        <div className={styles.sectionLabel}>🎨 Interfaz</div>
        <div className={styles.grid}>
          {themes.map((t) => (
            <button
              key={t.id}
              className={`${styles.themeCard} ${theme === t.id ? styles.active : ''}`}
              onClick={() => setTheme(t.id)}
              title={t.description}
            >
              <div className={styles.preview}>
                <div className={styles.previewBg}     style={{ background: t.preview.bg }} />
                <div className={styles.previewSurface} style={{ background: t.preview.surface }} />
                <div className={styles.previewAccent}  style={{ background: t.preview.accent }} />
              </div>
              <div className={styles.cardInfo}>
                <span className={styles.cardLabel}>{t.label}</span>
                <span className={styles.cardDesc}>{t.description}</span>
              </div>
              {theme === t.id && <span className={styles.checkmark}>✓</span>}
            </button>
          ))}
        </div>
      </div>

      {showMood && <div className={styles.divider} />}

      {/* ── Sección Scene Mood — solo GM ── */}
      {showMood && (
        <div className={styles.section}>
          <div className={styles.sectionLabel}>🌐 Ambiente de escena</div>
        <div className={styles.moodGrid}>
          {moods.map((m) => (
            <button
              key={m.id}
              className={`${styles.moodCard} ${mood === m.id ? styles.active : ''}`}
              onClick={() => setMood(m.id)}
              title={m.description}
            >
              {/* Preview: mini canvas teñido */}
              <div
                className={styles.moodPreview}
                style={{ '--mood-preview-tint': m.tint }}
              >
                <span className={styles.moodIcon}>{m.icon}</span>
              </div>
              <span className={styles.moodLabel}>{m.label}</span>
              {mood === m.id && <span className={styles.moodCheck}>✓</span>}
            </button>
          ))}
        </div>
        <p className={styles.moodHint}>
          Tiñe el canvas y las sombras sin afectar la interfaz.
        </p>
      </div>
      )}

    </div>
  );
}
