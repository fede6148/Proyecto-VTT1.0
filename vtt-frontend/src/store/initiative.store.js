// ── src/store/initiative.store.js ─────────────────────────────
import { create } from 'zustand';

const normalizeEncounterIds = (state = {}) => {
  if (Array.isArray(state.encounterIds)) {
    return state.encounterIds;
  }

  if (Array.isArray(state.encounterGroups)) {
    return state.encounterGroups
      .map(group => group.id ?? group._id)
      .filter(Boolean);
  }

  return [];
};

export const useInitiativeStore = create((set) => ({
  id: null,
  active: false,
  round: 1,
  currentIdx: 0,

  combatants: [],
  turnOrder: [],

  initPoolPlayers: [],
  initPoolNPC: [],

  encounterIds: [],
  encounterGroups: [],

  source: null,
  mode: 'manual',
  rollMode: 'manual',
  npcInitiativeMode: 'group',
  wave: 1,
  waveCount: 1,

  setState: (state = {}) => set({
    id: state.id ?? null,
    active: state.active ?? false,
    round: state.round ?? 1,
    currentIdx: state.currentIdx ?? 0,

    combatants: state.combatants ?? [],
    turnOrder: state.turnOrder ?? [],

    initPoolPlayers: state.initPoolPlayers ?? [],
    initPoolNPC: state.initPoolNPC ?? [],

    encounterIds: normalizeEncounterIds(state),
    encounterGroups: state.encounterGroups ?? [],

    source: state.source ?? null,
    mode: state.mode ?? state.rollMode ?? 'manual',
    rollMode: state.rollMode ?? state.mode ?? 'manual',
    npcInitiativeMode: state.npcInitiativeMode ?? 'group',
    wave: state.wave ?? state.waveCount ?? 1,
    waveCount: state.waveCount ?? state.wave ?? 1,
  }),

  endCombat: () => set({
    id: null,
    active: false,
    combatants: [],
    turnOrder: [],
    initPoolPlayers: [],
    initPoolNPC: [],
    round: 1,
    currentIdx: 0,
    encounterIds: [],
    encounterGroups: [],
    source: null,
    mode: 'manual',
    rollMode: 'manual',
    npcInitiativeMode: 'group',
    wave: 1,
    waveCount: 1,
  }),
}));
