// ── src/components/table/gm-panel/GMPanelToolbar.jsx ──────────
import { useState } from 'react';

import styles from './GMPanelToolbar.module.css';

import { ScenePopover } from './popovers/ScenePopover';
import { TokensPopover } from './popovers/TokensPopover';
import { CompendiumPopover } from './popovers/CompendiumPopover';
import { EditorPopover } from './popovers/EditorPopover';
import { FogPopover } from './popovers/FogPopover';
import { PlayersPopover } from './popovers/PlayersPopover';
import { RulerPopover } from './popovers/RulerPopover';
import { AppearancePopover } from './popovers/AppearancePopover';

const PANELS = [
  { id: 'scene',      icon: '🗺', title: 'Escena' },
  { id: 'tokens',     icon: '👥', title: 'Tokens' },
  { id: 'compendium', icon: '📚', title: 'Compendium' },
  { id: 'editor',     icon: '🏗', title: 'Editor' },
  { id: 'fog',        icon: '🌫', title: 'Fog' },
  { id: 'players',    icon: '🧑‍🤝‍🧑', title: 'Jugadores' },
  { id: 'ruler',      icon: '📏', title: 'Regla' },
  { id: 'appearance', icon: '🎨', title: 'Apariencia' },
];

export function GMPanelToolbar({
  isGM,
  campaignId,
  isEditingMap,
  onToggleEditMap,
}) {
  const [open, setOpen] = useState(null);

  if (!isGM) return null;

  const toggle = (panel) => {
    setOpen(prev => prev === panel ? null : panel);
  };

  const close = () => setOpen(null);

  const buttonClass = (panel) =>
    `${styles.toolButton} ${open === panel ? styles.toolButtonActive : ''}`;

  return (
    <aside className={styles.toolbar}>
      {PANELS.map(panel => (
        <button
          key={panel.id}
          type="button"
          className={buttonClass(panel.id)}
          onClick={() => toggle(panel.id)}
          title={panel.title}
        >
          {panel.icon}
        </button>
      ))}

      {open && (
        <div className={styles.popover}>
          {open === 'scene' && (
            <ScenePopover
              isGM={isGM}
              campaignId={campaignId}
              onClose={close}
            />
          )}

          {open === 'tokens' && (
            <TokensPopover
              isGM={isGM}
              campaignId={campaignId}
              onClose={close}
            />
          )}

          {open === 'compendium' && (
            <CompendiumPopover
              isGM={isGM}
              campaignId={campaignId}
              onClose={close}
            />
          )}

          {open === 'editor' && (
            <EditorPopover
              isGM={isGM}
              campaignId={campaignId}
              isEditingMap={isEditingMap}
              onToggleEditMap={onToggleEditMap}
              onClose={close}
            />
          )}

          {open === 'fog' && (
            <FogPopover
              isGM={isGM}
              campaignId={campaignId}
              onClose={close}
            />
          )}

          {open === 'players' && (
            <PlayersPopover
              isGM={isGM}
              campaignId={campaignId}
              onClose={close}
            />
          )}

          {open === 'ruler' && (
            <RulerPopover onClose={close} />
          )}

          {open === 'appearance' && (
            <AppearancePopover onClose={close} />
          )}
        </div>
      )}
    </aside>
  );
}
