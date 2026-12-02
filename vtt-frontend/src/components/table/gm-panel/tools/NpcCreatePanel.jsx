// ── src/components/table/gm-panel/tools/NpcCreatePanel.jsx ─────

import { useEffect, useMemo, useState } from 'react';
import { useEncounterStore } from '@/store/encounter.store';
import { useMapStore } from '@/store/map.store';
import { emitTokenCreate } from '@/socket/emitters';
import styles from '../GMPanelToolbar.module.css';

const initialForm = {
  name: 'NPC',
  imageUrl: '',
  hpCurrent: 10,
  hpMax: 10,
  sizeInCells: 1,
  visionRadius: 0,
  encounterId: '',
  visibilityGroup: '',
  isVisible: true,
};

export function NpcCreatePanel({ isGM, campaignId }) {
  const activeMap = useMapStore(s => s.activeMap);
  const activeMapId = activeMap?._id ?? null;

  const encountersById = useEncounterStore(s => s.encounters);
  const loadEncounters = useEncounterStore(s => s.loadEncounters);

  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isGM || !campaignId || !activeMapId) return;

    loadEncounters(campaignId, activeMapId);
  }, [isGM, campaignId, activeMapId, loadEncounters]);

  const encounters = useMemo(() => {
    return Object.values(encountersById ?? {})
      .filter(encounter => {
        if (!activeMapId) return false;
        return String(encounter.mapId) === String(activeMapId);
      })
      .sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
  }, [encountersById, activeMapId]);

  if (!isGM) return null;

  const setField = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleCreate = (e) => {
    e?.preventDefault();

    if (!activeMapId) {
      setError('No hay mapa activo para crear el NPC.');
      return;
    }

    const name = form.name.trim();

    if (!name) {
      setError('El nombre es obligatorio.');
      return;
    }

    const selectedEncounter = encounters.find(
      encounter => String(encounter._id) === String(form.encounterId)
    );

    emitTokenCreate(campaignId, {
      mapId: activeMapId,
      name,
      imageUrl: form.imageUrl.trim() || null,

      // Posición inicial simple. Después se puede mejorar con spawn o celda seleccionada.
      col: 1,
      row: 1,

      isPlayerToken: false,
      ownerId: null,
      characterId: null,

      isVisible: selectedEncounter
        ? Boolean(selectedEncounter.visible)
        : form.isVisible,

      encounterId: selectedEncounter?._id ?? null,
      visibilityGroup: selectedEncounter?.name ?? null,

      visionRadius: parseInt(form.visionRadius, 10) || 0,
      sizeInCells: parseInt(form.sizeInCells, 10) || 1,

      hp: {
        current: parseInt(form.hpCurrent, 10) || 0,
        max: parseInt(form.hpMax, 10) || 1,
      },

      conditions: [],
      stats: {},
    });

    setError('');
    setForm(initialForm);
  };

  return (
    <form className={styles.form} onSubmit={handleCreate}>
      <div className={styles.field}>
        <label>Nombre</label>
        <input
          value={form.name}
          onChange={e => setField('name', e.target.value)}
          placeholder="Goblin, Lobo, Bandido..."
        />
      </div>

      <div className={styles.field}>
        <label>Imagen</label>
        <input
          value={form.imageUrl}
          onChange={e => setField('imageUrl', e.target.value)}
          placeholder="https://..."
        />
      </div>

      <div className={styles.grid2}>
        <div className={styles.field}>
          <label>HP actual</label>
          <input
            type="number"
            min="0"
            value={form.hpCurrent}
            onChange={e => setField('hpCurrent', e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label>HP máximo</label>
          <input
            type="number"
            min="1"
            value={form.hpMax}
            onChange={e => setField('hpMax', e.target.value)}
          />
        </div>
      </div>

      <div className={styles.grid2}>
        <div className={styles.field}>
          <label>Tamaño</label>
          <input
            type="number"
            min="1"
            max="4"
            value={form.sizeInCells}
            onChange={e => setField('sizeInCells', e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label>Visión</label>
          <input
            type="number"
            min="0"
            max="20"
            value={form.visionRadius}
            onChange={e => setField('visionRadius', e.target.value)}
          />
        </div>
      </div>

      <div className={styles.field}>
        <label>Encuentro</label>

        <select
          value={form.encounterId}
          onChange={e => {
            const encounterId = e.target.value;
            const selected = encounters.find(encounter => encounter._id === encounterId);

            setForm(prev => ({
              ...prev,
              encounterId,
              visibilityGroup: selected?.name ?? '',
            }));
          }}
        >
          <option value="">— Sin encuentro —</option>

          {encounters.map(encounter => (
            <option key={encounter._id} value={encounter._id}>
              {encounter.name}
            </option>
          ))}
        </select>
      </div>

      <label className={styles.checkRow}>
        <input
          type="checkbox"
          checked={form.isVisible}
          disabled={!!form.encounterId}
          onChange={e => setField('isVisible', e.target.checked)}
        />
        Visible para jugadores
      </label>

      {form.encounterId && (
        <small style={{ opacity: 0.75 }}>
          La visibilidad queda controlada por el encuentro seleccionado.
        </small>
      )}

      {error && (
        <p className={styles.error}>{error}</p>
      )}

      {!activeMapId && (
        <p className={styles.error}>⚠ No hay mapa activo.</p>
      )}

      <button
        type="submit"
        className={styles.primaryAction}
        disabled={!activeMapId}
      >
        ➕ Crear NPC
      </button>
    </form>
  );
}