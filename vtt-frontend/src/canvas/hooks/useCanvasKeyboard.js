// ── src/canvas/hooks/useCanvasKeyboard.js ─────────────────────
import { useEffect } from 'react';

import { useMapStore } from '@/store/map.store';
import { emitTokenMove } from '@/socket/emitters';
import { resolveRequest, keyToRequest } from '../movement.engine';

const MOVE_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'w',
  'a',
  's',
  'd',
]);

function isTypingInEditable(event) {
  const target = event.target;
  if (!target) return false;

  const tag = target.tagName?.toLowerCase();

  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

function normalizeKey(event) {
  return event.key.length === 1
    ? event.key.toLowerCase()
    : event.key;
}

function canMoveToken({ isGM, token, user }) {
  if (isGM) return true;

  const userId = user?._id ?? user?.id;
  if (!userId) return false;

  return token.ownerId === userId;
}

export function useCanvasKeyboard({
  enabled = true,
  campaignId,
  isGM,
  user,
  getLayout,
}) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event) => {
      if (isTypingInEditable(event)) return;

      const key = normalizeKey(event);

      if (!MOVE_KEYS.has(key)) return;

      const { activeMap, selectedTokenId, tokens } = useMapStore.getState();

      if (!activeMap || !selectedTokenId) return;

      const token = tokens[selectedTokenId];

      if (!token) return;

      if (!canMoveToken({ isGM, token, user })) return;

      event.preventDefault();

      const layout = getLayout?.();

      if (!layout) return;

      const request = keyToRequest(
        key,
        token,
        layout,
        activeMap.walls ?? [],
        activeMap.openings ?? []
      );

      if (!request) return;

      const result = resolveRequest(request);

      useMapStore.getState().moveToken(
        selectedTokenId,
        result.col,
        result.row
      );

      emitTokenMove(
        campaignId,
        selectedTokenId,
        result.col,
        result.row
      );
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled, campaignId, isGM, user, getLayout]);
}
