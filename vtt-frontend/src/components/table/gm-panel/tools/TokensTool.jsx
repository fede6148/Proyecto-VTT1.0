// ── src/components/table/gm-panel/tools/TokensTool.jsx ────────
import { useState } from 'react';
import { NpcCreatePanel } from '@/components/table/gm-panel/tools/NpcCreatePanel';
import { EncounterManager } from '@/components/table/gm-panel/tools/EncounterManager';
import { PartyManager } from '@/components/table/gm-panel/tools/PartyManager';
import styles from '../GMPanelToolbar.module.css';

export function TokensTool({ isGM, campaignId }) {
  const [tab, setTab] = useState('npc');

  if (!isGM) return null;

  return (
    <>
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${tab === 'npc' ? styles.tabActive : ''}`}
          onClick={() => setTab('npc')}
        >
          NPC
        </button>

        <button
          className={`${styles.tab} ${tab === 'encounters' ? styles.tabActive : ''}`}
          onClick={() => setTab('encounters')}
        >
          Encuentros
        </button>

        <button
          className={`${styles.tab} ${tab === 'party' ? styles.tabActive : ''}`}
          onClick={() => setTab('party')}
        >
          Party
        </button>
      </div>

      <div className={styles.panelBody}>
        {tab === 'npc' && (
          <section className={styles.section}>
            <h4>Crear NPC</h4>
            <NpcCreatePanel isGM={isGM} campaignId={campaignId} />
          </section>
        )}

        {tab === 'encounters' && (
          <section className={styles.section}>
            <h4>Encuentros</h4>
            <EncounterManager isGM={isGM} campaignId={campaignId} />
          </section>
        )}

        {tab === 'party' && (
          <section className={styles.section}>
            <h4>Party</h4>
            <PartyManager isGM={isGM} campaignId={campaignId} />
          </section>
        )}
      </div>
    </>
  );
}
