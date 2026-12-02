// ── src/components/table/gm-panel/tools/EncounterManager.jsx ──
import { useEffect, useMemo, useState } from 'react';

import { useMapStore } from '@/store/map.store';
import { useCameraStore } from '@/store/camera.store';
import { useEncounterStore } from '@/store/encounter.store';
import { useCompendiumStore } from '@/store/compendium.store';
import { useUiStore } from '@/store/ui.store';
import {
  emitMapSync,
  emitInitiativeStartFromEncounters,
  emitInitiativeAddEncounterWave,
} from '@/socket/emitters';
import { getMapLayout, IMAGE_CACHE } from '@/canvas/renderer';

import styles from '../GMPanelToolbar.module.css';

const initialForm = {
  name: '',
  description: '',
};

const smallInputStyle = {
  width: '100%',
  minWidth: 0,
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'rgba(0,0,0,0.28)',
  color: 'inherit',
  padding: '7px 8px',
  fontSize: '0.74rem',
  outline: 'none',
};

const addCreatureBoxStyle = {
  marginTop: 9,
  padding: 8,
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.08)',
  background: 'rgba(255,255,255,0.025)',
  display: 'grid',
  gridTemplateColumns: '1fr 58px auto',
  gap: 6,
  alignItems: 'center',
};

const clampNumber = (value, min, max) => {
  const n = Number.parseInt(value, 10);

  if (!Number.isFinite(n)) return min;

  return Math.max(min, Math.min(max, n));
};

const FORMATION_OFFSETS = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [2, 0],
  [-2, 0],
  [0, 2],
  [0, -2],
  [2, 1],
  [-2, 1],
  [2, -1],
  [-2, -1],
  [1, 2],
  [-1, 2],
  [1, -2],
  [-1, -2],
];

const getCanvasElement = () => {
  return document.querySelector('[data-vtt-canvas="main"]');
};

const getCameraCenterCell = ({
  activeMap,
  campaignId,
  activeMapId,
  getCamera,
}) => {
  if (!activeMap || !campaignId || !activeMapId) {
    return null;
  }

  const canvas = getCanvasElement();

  if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
    return null;
  }

  const camera = getCamera(campaignId, activeMapId) ?? {
    x: 0,
    y: 0,
    zoom: 1,
  };

  const zoom = camera.zoom || 1;

  const centerScreenX = canvas.width / 2;
  const centerScreenY = canvas.height / 2;

  const worldX = (centerScreenX - (camera.x ?? 0)) / zoom;
  const worldY = (centerScreenY - (camera.y ?? 0)) / zoom;

  const bgUrl = activeMap.imageUrl ?? null;
  const bgEntry = bgUrl ? (IMAGE_CACHE[bgUrl] ?? null) : null;
  const layout = getMapLayout(activeMap, bgEntry);

  const cols = activeMap.cols ?? 1;
  const rows = activeMap.rows ?? 1;

  const cellW = layout.imgW / cols;
  const cellH = layout.imgH / rows;

  const offsetX = layout.offsetX + (activeMap.imageOffsetX ?? 0);
  const offsetY = layout.offsetY + (activeMap.imageOffsetY ?? 0);

  const col = Math.floor((worldX - offsetX) / cellW);
  const row = Math.floor((worldY - offsetY) / cellH);

  return {
    col: Math.max(0, Math.min(cols - 1, col)),
    row: Math.max(0, Math.min(rows - 1, row)),
  };
};

export function EncounterManager({ isGM, campaignId }) {
  const addToast = useUiStore(s => s.addToast);
  const setInitiativeOpen = useUiStore(s => s.setInitiativeOpen ?? null);
  const toggleInitiative = useUiStore(s => s.toggleInitiative);

  const activeMap = useMapStore(s => s.activeMap);
  const tokens = useMapStore(s => s.tokens);

  const activeMapId = activeMap?._id ?? null;
  const getCamera = useCameraStore(s => s.getCamera);

  const encountersById = useEncounterStore(s => s.encounters);
  const loading = useEncounterStore(s => s.loading);
  const error = useEncounterStore(s => s.error);
  const loadEncounters = useEncounterStore(s => s.loadEncounters);
  const createEncounter = useEncounterStore(s => s.createEncounter);
  const updateEncounter = useEncounterStore(s => s.updateEncounter);
  const deleteEncounter = useEncounterStore(s => s.deleteEncounter);

  const creaturesById = useCompendiumStore(s => s.creatures);
  const compendiumLoading = useCompendiumStore(s => s.isLoading);
  const compendiumSaving = useCompendiumStore(s => s.isSaving);
  const loadCreatures = useCompendiumStore(s => s.list);
  const spawnCreature = useCompendiumStore(s => s.spawn);

  const [form, setForm] = useState(initialForm);
  const [selectedCreatureByEncounter, setSelectedCreatureByEncounter] = useState({});
  const [quantityByEncounter, setQuantityByEncounter] = useState({});
  const [spawningEncounterId, setSpawningEncounterId] = useState(null);

  const [selectedEncounterIds, setSelectedEncounterIds] = useState([]);
  const [initiativeMode, setInitiativeMode] = useState('manual');
  const [initiativeBusy, setInitiativeBusy] = useState(false);

  useEffect(() => {
    if (!isGM || !campaignId || !activeMapId) return;

    loadEncounters(campaignId, activeMapId);
  }, [isGM, campaignId, activeMapId, loadEncounters]);

  useEffect(() => {
    if (!isGM || !campaignId) return;

    loadCreatures(campaignId).catch(() => {});
  }, [isGM, campaignId, loadCreatures]);

  const encounters = useMemo(() => {
    return Object.values(encountersById ?? {})
      .filter(encounter => {
        if (!activeMapId) return false;
        return String(encounter.mapId) === String(activeMapId);
      })
      .sort((a, b) =>
        String(a.name ?? '').localeCompare(String(b.name ?? ''))
      );
  }, [encountersById, activeMapId]);

  const creatures = useMemo(() => {
    return Object.values(creaturesById ?? {})
      .filter(creature => creature && creature.isArchived !== true)
      .sort((a, b) =>
        String(a.name ?? '').localeCompare(String(b.name ?? ''))
      );
  }, [creaturesById]);

  const tokensByEncounter = useMemo(() => {
    const result = {};

    encounters.forEach(encounter => {
      result[String(encounter._id)] = [];
    });

    Object.values(tokens ?? {}).forEach(token => {
      if (!token) return;
      if (token.isPlayerToken) return;
      if (token.ownerId) return;
      if (token.characterId) return;

      const encounterId = String(token.encounterId ?? '');

      if (encounterId && result[encounterId]) {
        result[encounterId].push(token);
        return;
      }

      const visibilityGroup = String(
        token.visibilityGroup ?? ''
      ).trim();

      if (!visibilityGroup) return;

      const encounter = encounters.find(
        enc => enc.name === visibilityGroup
      );

      if (encounter) {
        result[String(encounter._id)]?.push(token);
      }
    });

    return result;
  }, [tokens, encounters]);

  const tokenCountByEncounter = useMemo(() => {
    const counts = {};

    Object.entries(tokensByEncounter).forEach(([encounterId, list]) => {
      counts[encounterId] = list.length;
    });

    return counts;
  }, [tokensByEncounter]);

  const selectedTokenCount = useMemo(() => {
    return selectedEncounterIds.reduce((total, encounterId) => {
      return total + (tokensByEncounter[String(encounterId)]?.length ?? 0);
    }, 0);
  }, [selectedEncounterIds, tokensByEncounter]);

  const selectedEncounterCount = selectedEncounterIds.length;

  if (!isGM) return null;

  const openInitiativePanel = () => {
    if (setInitiativeOpen) {
      setInitiativeOpen(true);
      return;
    }

    toggleInitiative?.();
  };

  const handleCreate = async (e) => {
    e?.preventDefault();

    if (!activeMapId) return;

    const name = form.name.trim();
    if (!name) return;

    const created = await createEncounter(campaignId, {
      mapId: activeMapId,
      name,
      description: form.description.trim(),
      visible: false,
    });

    if (created) {
      setForm(initialForm);
    }
  };

  const handleToggleVisible = async (encounter) => {
    const updated = await updateEncounter(
      campaignId,
      encounter._id,
      {
        visible: !encounter.visible,
      }
    );

    if (!updated) return;

    await loadEncounters(
      campaignId,
      activeMapId
    );

    emitMapSync(campaignId);
  };

  const handleDelete = (encounter) => {
    const ok = window.confirm(
      `¿Eliminar el encuentro "${encounter.name}"?`
    );

    if (!ok) return;

    deleteEncounter(campaignId, encounter._id);
  };

  const handleSelectCreatureForEncounter = (encounterId, creatureId) => {
    setSelectedCreatureByEncounter(prev => ({
      ...prev,
      [String(encounterId)]: creatureId,
    }));
  };

  const handleQuantityChange = (encounterId, value) => {
    setQuantityByEncounter(prev => ({
      ...prev,
      [String(encounterId)]: clampNumber(value, 1, 20),
    }));
  };

  const toggleEncounterForInitiative = (encounterId) => {
    const id = String(encounterId);

    setSelectedEncounterIds(prev => (
      prev.includes(id)
        ? prev.filter(existing => existing !== id)
        : [...prev, id]
    ));
  };

  const selectAllEncounters = () => {
    setSelectedEncounterIds(
      encounters.map(encounter => String(encounter._id))
    );
  };

  const clearSelectedEncounters = () => {
    setSelectedEncounterIds([]);
  };

  const getSpawnPointForEncounter = (encounter, indexOffset = 0) => {
    const count = tokenCountByEncounter[String(encounter._id)] ?? 0;

    const cameraCenter = getCameraCenterCell({
      activeMap,
      campaignId,
      activeMapId,
      getCamera,
    });

    const baseCol = cameraCenter?.col
      ?? Math.max(0, Math.floor((activeMap?.cols ?? 10) / 2));

    const baseRow = cameraCenter?.row
      ?? Math.max(0, Math.floor((activeMap?.rows ?? 10) / 2));

    const [dc, dr] = FORMATION_OFFSETS[
      (count + indexOffset) % FORMATION_OFFSETS.length
    ];

    return {
      col: Math.max(0, Math.min((activeMap?.cols ?? 1) - 1, baseCol + dc)),
      row: Math.max(0, Math.min((activeMap?.rows ?? 1) - 1, baseRow + dr)),
    };
  };

  const handleAddCreatureToEncounter = async (encounter) => {
    if (!activeMapId) {
      addToast?.('No hay mapa activo.', 'error');
      return;
    }

    const encounterId = String(encounter._id);
    const creatureId = selectedCreatureByEncounter[encounterId];

    if (!creatureId) {
      addToast?.('Elegí una criatura del Compendium.', 'error');
      return;
    }

    const creature = creaturesById[creatureId];

    if (!creature) {
      addToast?.('No se encontró la criatura seleccionada.', 'error');
      return;
    }

    const qty = clampNumber(quantityByEncounter[encounterId] ?? 1, 1, 20);

    setSpawningEncounterId(encounterId);

    try {
      for (let i = 0; i < qty; i += 1) {
        const { col, row } = getSpawnPointForEncounter(encounter, i);

        await spawnCreature(campaignId, creatureId, {
          mapId: activeMapId,
          col,
          row,
          encounterId: encounter._id,
          visible: Boolean(encounter.visible),
          name: qty > 1
            ? `${creature.name} ${i + 1}`
            : creature.name,
        });
      }

      emitMapSync(campaignId);

      addToast?.(
        `${creature.name} ×${qty} agregado a ${encounter.name}`,
        'success'
      );
    } catch (err) {
      addToast?.(
        err.response?.data?.error ?? 'Error al agregar criatura al encuentro',
        'error'
      );
    } finally {
      setSpawningEncounterId(null);
    }
  };

  const handleStartInitiative = () => {
    if (selectedEncounterIds.length === 0) {
      addToast?.('Seleccioná al menos un encuentro.', 'error');
      return;
    }

    if (selectedTokenCount === 0) {
      addToast?.('Los encuentros seleccionados no tienen tokens.', 'error');
      return;
    }

    setInitiativeBusy(true);

    emitInitiativeStartFromEncounters(
      campaignId,
      {
        encounterIds: selectedEncounterIds,
        mode: initiativeMode,
      },
      (res) => {
        setInitiativeBusy(false);

        if (!res?.ok) {
          addToast?.(res?.error ?? 'No se pudo iniciar iniciativa.', 'error');
          return;
        }

        openInitiativePanel();

        addToast?.(
          `Iniciativa iniciada con ${res.state?.combatants?.length ?? selectedTokenCount} combatientes.`,
          'success'
        );
      }
    );
  };

  const handleAddWave = () => {
    if (selectedEncounterIds.length === 0) {
      addToast?.('Seleccioná al menos un encuentro para la oleada.', 'error');
      return;
    }

    if (selectedTokenCount === 0) {
      addToast?.('Los encuentros seleccionados no tienen tokens.', 'error');
      return;
    }

    setInitiativeBusy(true);

    emitInitiativeAddEncounterWave(
      campaignId,
      {
        encounterIds: selectedEncounterIds,
        mode: initiativeMode,
      },
      (res) => {
        setInitiativeBusy(false);

        if (!res?.ok) {
          addToast?.(res?.error ?? 'No se pudo agregar la oleada.', 'error');
          return;
        }

        openInitiativePanel();

        addToast?.(
          `Oleada agregada: ${selectedTokenCount} combatiente(s).`,
          'success'
        );
      }
    );
  };

  return (
    <div className={styles.encounterManager}>
      <form className={styles.form} onSubmit={handleCreate}>
        <div className={styles.field}>
          <label>Nuevo encuentro</label>

          <input
            value={form.name}
            onChange={e =>
              setForm(f => ({
                ...f,
                name: e.target.value,
              }))
            }
            placeholder="Campamento Goblin"
          />
        </div>

        <div className={styles.field}>
          <label>Descripción</label>

          <input
            value={form.description}
            onChange={e =>
              setForm(f => ({
                ...f,
                description: e.target.value,
              }))
            }
            placeholder="Opcional"
          />
        </div>

        <button
          type="submit"
          className={styles.primaryAction}
          disabled={
            !activeMapId ||
            loading ||
            !form.name.trim()
          }
        >
          Crear encuentro
        </button>
      </form>

      <section className={styles.initiativeEncounterBox}>
        <div className={styles.initiativeEncounterHeader}>
          <strong>⚔ Iniciativa por encuentros</strong>

          <span>
            {selectedEncounterCount} grupo(s) · {selectedTokenCount} token(s)
          </span>
        </div>

        <p className={styles.initiativeEncounterHint}>
          Seleccioná grupos de NPC para iniciar combate o agregarlos como oleada.
        </p>

        <div className={styles.initiativeEncounterSection}>
          <span className={styles.initiativeEncounterLabel}>Selección</span>

          <div className={styles.initiativeEncounterGrid}>
            <button
              type="button"
              className={styles.initiativeGhostBtn}
              onClick={selectAllEncounters}
              disabled={encounters.length === 0}
              title="Selecciona todos los encuentros del mapa activo."
            >
              Todos
            </button>

            <button
              type="button"
              className={styles.initiativeGhostBtn}
              onClick={clearSelectedEncounters}
              disabled={selectedEncounterIds.length === 0}
              title="Limpia la selección de encuentros."
            >
              Limpiar
            </button>
          </div>
        </div>

        <div className={styles.initiativeEncounterSection}>
          <span className={styles.initiativeEncounterLabel}>Modo</span>

          <select
            className={styles.initiativeEncounterSelect}
            value={initiativeMode}
            onChange={e => setInitiativeMode(e.target.value)}
            title="Manual: carga valores a mano. Automática: tira 1d20 + bonus."
          >
            <option value="manual">Manual</option>
            <option value="auto">Automática</option>
          </select>
        </div>

        <div className={styles.initiativeEncounterSection}>
          <span className={styles.initiativeEncounterLabel}>Acciones</span>

          <div className={styles.initiativeEncounterGrid}>
            <button
              type="button"
              className={styles.initiativePrimaryBtn}
              onClick={handleStartInitiative}
              disabled={initiativeBusy || selectedEncounterCount === 0 || selectedTokenCount === 0}
              title="Inicia una nueva iniciativa usando todos los tokens de los encuentros seleccionados."
            >
              {initiativeBusy ? '...' : 'Iniciar iniciativa'}
            </button>

            <button
              type="button"
              className={styles.initiativeAccentBtn}
              onClick={handleAddWave}
              disabled={initiativeBusy || selectedEncounterCount === 0 || selectedTokenCount === 0}
              title="Agrega los encuentros seleccionados al combate activo como nueva oleada."
            >
              {initiativeBusy ? '...' : 'Agregar oleada'}
            </button>
          </div>
        </div>

        <div className={styles.initiativeEncounterSummary}>
          Seleccionados:{' '}
          <strong>{selectedEncounterCount}</strong> grupo(s) ·{' '}
          <strong>{selectedTokenCount}</strong> token(s)
        </div>
      </section>

      {!activeMapId && (
        <p className={styles.error}>
          ⚠ No hay mapa activo.
        </p>
      )}

      {error && (
        <p className={styles.error}>
          {error}
        </p>
      )}

      <div className={styles.encounterList}>
        {loading && (
          <p className={styles.muted}>
            Cargando encuentros...
          </p>
        )}

        {!loading && encounters.length === 0 && (
          <p className={styles.muted}>
            Este mapa todavía no tiene encuentros creados.
          </p>
        )}

        {encounters.map(encounter => {
          const encounterId = String(encounter._id);

          const tokenCount =
            tokenCountByEncounter[
              encounterId
            ] ?? 0;

          const selectedCreatureId =
            selectedCreatureByEncounter[encounterId] ?? '';

          const qty =
            quantityByEncounter[encounterId] ?? 1;

          const isSpawning =
            spawningEncounterId === encounterId ||
            compendiumSaving;

          const selectedForInitiative =
            selectedEncounterIds.includes(encounterId);

          return (
            <article
              key={encounter._id}
              className={styles.encounterCard}
              style={{
                borderColor: selectedForInitiative
                  ? 'rgba(200,150,60,.62)'
                  : undefined,
                boxShadow: selectedForInitiative
                  ? '0 0 0 1px rgba(200,150,60,.18)'
                  : undefined,
              }}
            >
              <header className={styles.encounterHeader}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'auto 1fr',
                    gap: 7,
                    alignItems: 'start',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedForInitiative}
                    onChange={() => toggleEncounterForInitiative(encounterId)}
                    title="Incluir este encuentro en la iniciativa o en una oleada."
                  />

                  <div>
                    <strong>
                      {encounter.name}
                    </strong>

                    {encounter.description && (
                      <p>
                        {encounter.description}
                      </p>
                    )}
                  </div>
                </div>

                <span className={styles.badge}>
                  {encounter.visible
                    ? 'Visible'
                    : 'Oculto'}
                </span>
              </header>

              <div className={styles.encounterMeta}>
                <span>
                  {tokenCount} token(s)
                </span>

                <span>
                  Iniciativa:{' '}
                  {encounter.initiativeEnabled
                    ? 'Sí'
                    : 'No'}
                </span>
              </div>

              <div style={addCreatureBoxStyle}>
                <select
                  style={smallInputStyle}
                  value={selectedCreatureId}
                  disabled={compendiumLoading || creatures.length === 0}
                  onChange={e =>
                    handleSelectCreatureForEncounter(
                      encounterId,
                      e.target.value
                    )
                  }
                >
                  <option value="">
                    {compendiumLoading
                      ? 'Cargando criaturas...'
                      : creatures.length === 0
                        ? 'Sin criaturas en Compendium'
                        : 'Agregar criatura...'}
                  </option>

                  {creatures.map(creature => (
                    <option
                      key={creature._id}
                      value={creature._id}
                    >
                      {creature.name}
                      {creature.category ? ` · ${creature.category}` : ''}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min="1"
                  max="20"
                  value={qty}
                  disabled={isSpawning}
                  onChange={e =>
                    handleQuantityChange(
                      encounterId,
                      e.target.value
                    )
                  }
                  title="Cantidad"
                  style={{
                    ...smallInputStyle,
                    textAlign: 'center',
                  }}
                />

                <button
                  type="button"
                  onClick={() =>
                    handleAddCreatureToEncounter(encounter)
                  }
                  disabled={
                    !selectedCreatureId ||
                    isSpawning ||
                    !activeMapId
                  }
                  title="Crear token de esta criatura dentro del encuentro cerca del centro visible de la cámara"
                >
                  {isSpawning ? '...' : `➕×${qty}`}
                </button>
              </div>

              <div className={styles.inlineActions}>
                <button
                  type="button"
                  onClick={() =>
                    handleToggleVisible(encounter)
                  }
                >
                  {encounter.visible
                    ? 'Ocultar'
                    : 'Activar'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleDelete(encounter)
                  }
                >
                  Eliminar
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
