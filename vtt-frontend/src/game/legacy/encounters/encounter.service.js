// ── src/game/encounters/encounter.service.js ───────────────────

import { emitTokenDelete, emitTokenUpdate } from '@/socket/emitters';

const getEncounterName = (token) => {
  const name = String(token.visibilityGroup ?? '').trim();
  return name || null;
};

export function getTokenEncounterName(token) {
  return getEncounterName(token) ?? 'Individual';
}

export function isEncounterNpc(token) {
  return (
    token &&
    !token.isPlayerToken &&
    !token.ownerId &&
    !token.characterId
  );
}

export function getNpcTokens(tokens = {}) {
  return Object.values(tokens ?? {})
    .filter(isEncounterNpc);
}

export function getEncounterTokens(tokens = {}, encounterName) {
  const cleanName = String(encounterName ?? '').trim();

  if (!cleanName) return [];

  return getNpcTokens(tokens)
    .filter(token => getEncounterName(token) === cleanName);
}

export function buildEncounters(tokens = {}) {
  const grouped = new Map();

  getNpcTokens(tokens).forEach((token) => {
    const encounterName = getEncounterName(token);

    if (!encounterName) return;

    if (!grouped.has(encounterName)) {
      grouped.set(encounterName, []);
    }

    grouped.get(encounterName).push(token);
  });

  return [...grouped.entries()]
    .map(([name, members]) => ({
      name,
      members,
      count: members.length,
      visibleCount: members.filter(t => t.isVisible ?? true).length,
      hiddenCount: members.filter(t => !(t.isVisible ?? true)).length,
      allVisible: members.every(t => t.isVisible ?? true),
      allHidden: members.every(t => !(t.isVisible ?? true)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function updateEncounterVisibility(campaignId, tokens, encounterName, isVisible) {
  getEncounterTokens(tokens, encounterName).forEach((token) => {
    emitTokenUpdate(campaignId, token._id, {
      isVisible,
    });
  });
}

export function activateEncounter(campaignId, tokens, encounterName) {
  updateEncounterVisibility(campaignId, tokens, encounterName, true);
}

export function hideEncounter(campaignId, tokens, encounterName) {
  updateEncounterVisibility(campaignId, tokens, encounterName, false);
}

export function deleteEncounter(campaignId, tokens, encounterName) {
  getEncounterTokens(tokens, encounterName).forEach((token) => {
    emitTokenDelete(campaignId, token._id);
  });
}

export function assignTokenToEncounter(campaignId, tokenId, encounterName) {
  const cleanName = String(encounterName ?? '').trim();

  emitTokenUpdate(campaignId, tokenId, {
    visibilityGroup: cleanName || null,
  });
}