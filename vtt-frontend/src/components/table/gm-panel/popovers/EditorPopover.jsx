// ── src/components/table/gm-panel/popovers/EditorPopover.jsx ──
import { useState } from 'react';
import { useUiStore } from '@/store/ui.store';

import { WallPopover } from './WallPopover';
import { LightPopover } from './LightPopover';
import { RegionPopover } from './RegionPopover';
import { GridPopover } from './GridPopover';

import styles from '../GMPanelToolbar.module.css';

const EDITOR_SECTIONS = [
  {
    id: 'walls',
    icon: '🧱',
    label: 'Paredes',
    description: 'Paredes, puertas, ventanas y aperturas.',
  },
  {
    id: 'lights',
    icon: '💡',
    label: 'Luces',
    description: 'Luces puntuales, presets y ambiente de escena.',
  },
  {
    id: 'regions',
    icon: '🗺',
    label: 'Regiones',
    description: 'Zonas, triggers y acciones de escena.',
  },
  {
    id: 'grid',
    icon: '⊞',
    label: 'Grilla',
    description: 'Calibración, preview, tamaño y movimiento de imagen.',
  },
];

export function EditorPopover({
  isGM,
  campaignId,
  isEditingMap,
  onToggleEditMap,
}) {
  const activeTool = useUiStore(s => s.activeTool);
  const setActiveTool = useUiStore(s => s.setActiveTool);
  const [openSection, setOpenSection] = useState('walls');

  if (!isGM) return null;

  const ensureEditMode = () => {
    if (!isEditingMap && onToggleEditMap) {
      onToggleEditMap();
    }
  };

  const openTool = (sectionId) => {
    ensureEditMode();
    setOpenSection(prev => prev === sectionId ? null : sectionId);

    if (sectionId === 'walls') setActiveTool('wall');
    if (sectionId === 'lights') setActiveTool('light:place');
    if (sectionId === 'regions') setActiveTool('region:rect');
    if (sectionId === 'grid') setActiveTool('grid');
  };

  const closeInner = () => {
    setOpenSection(null);
    setActiveTool('select');
  };

  const isActive = (sectionId) => {
    if (sectionId === 'walls') {
      return activeTool === 'wall' || String(activeTool).startsWith('wall:') || String(activeTool).startsWith('opening:');
    }

    if (sectionId === 'lights') {
      return String(activeTool).startsWith('light:');
    }

    if (sectionId === 'regions') {
      return String(activeTool).startsWith('region:');
    }

    if (sectionId === 'grid') {
      return activeTool === 'grid' || activeTool === 'moveImage';
    }

    return false;
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>🏗 Editor</h3>
        <p>Paredes, luces, regiones y grilla del mapa activo.</p>
      </div>

      <div className={styles.panelBody}>
        <section className={styles.section}>
          <button
            type="button"
            className={`${styles.actionButton} ${isEditingMap ? styles.actionButtonActive : ''}`}
            onClick={onToggleEditMap}
          >
            {isEditingMap ? '✅ Edición de mapa activa' : '✏️ Activar edición de mapa'}
          </button>

          <p className={styles.muted}>
            Las herramientas del editor modifican el mapa activo. Si abrís una herramienta, la edición se activa automáticamente.
          </p>
        </section>

        <div className={styles.panelDivider} />

        <section className={styles.section}>
          <h4>Herramientas</h4>

          <div className={styles.toolGrid}>
            {EDITOR_SECTIONS.map(section => (
              <button
                key={section.id}
                type="button"
                className={`${styles.actionButton} ${openSection === section.id || isActive(section.id) ? styles.actionButtonActive : ''}`}
                onClick={() => openTool(section.id)}
                title={section.description}
              >
                <span>{section.icon}</span>
                <span>{section.label}</span>
              </button>
            ))}
          </div>
        </section>

        {openSection && (
          <>
            <div className={styles.panelDivider} />

            {openSection === 'walls' && (
              <WallPopover campaignId={campaignId} onClose={closeInner} />
            )}

            {openSection === 'lights' && (
              <LightPopover campaignId={campaignId} onClose={closeInner} />
            )}

            {openSection === 'regions' && (
              <RegionPopover campaignId={campaignId} onClose={closeInner} />
            )}

            {openSection === 'grid' && (
              <GridPopover campaignId={campaignId} onClose={closeInner} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
