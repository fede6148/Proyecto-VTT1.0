// ── src/components/ui/SceneMoodSelector.jsx ──────────────────

import { useSceneMood } from '../../hooks/useSceneMood';
import styles from './SceneMoodSelector.module.css';

export default function SceneMoodSelector({ onClose }) {
  const { mood, setMood, moods } = useSceneMood();

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.title}>
          Ambiente de escena
        </span>

        {onClose && (
          <button
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        )}
      </div>

      <div className={styles.grid}>
        {moods.map((m) => (
          <button
            key={m.id}
            className={`
              ${styles.moodCard}
              ${mood === m.id ? styles.active : ''}
            `}
            onClick={() => setMood(m.id)}
            title={m.description}
          >
            <div className={styles.preview}>
              <div
                className={styles.previewBg}
                style={{
                  background: m.preview.bg,
                }}
              />

              <div
                className={styles.previewSurface}
                style={{
                  background: m.preview.surface,
                }}
              />

              <div
                className={styles.previewAccent}
                style={{
                  background: m.preview.accent,
                }}
              />
            </div>

            <div className={styles.cardInfo}>
              <span className={styles.cardLabel}>
                {m.label}
              </span>

              <span className={styles.cardDesc}>
                {m.description}
              </span>
            </div>

            {mood === m.id && (
              <span
                className={styles.checkmark}
                aria-label="activo"
              >
                ✓
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}