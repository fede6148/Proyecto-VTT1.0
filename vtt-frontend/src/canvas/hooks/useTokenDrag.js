// ── src/canvas/hooks/useTokenDrag.js ──────────────────────────
import { useRef, useCallback } from 'react';
import { useMapStore } from '@/store/map.store';
import { emitTokenMove } from '@/socket/emitters';
import { resolveRequest, dragToRequest } from '../movement.engine';
import { getTokenCollisionPreview } from '@/game/tokens/tokenCollision';

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

const getTokenId = (token) => String(token?._id ?? token?.id ?? '');

const getTokenSize = (token) => Math.max(
  1,
  parseInt(token?.sizeInCells, 10) || 1
);

const isInMapBounds = (token, col, row, activeMap) => {
  if (!token || !activeMap) return false;

  const size = getTokenSize(token);
  const cols = Number(activeMap.cols ?? 0);
  const rows = Number(activeMap.rows ?? 0);

  if (!cols || !rows) return true;

  return (
    col >= 0 &&
    row >= 0 &&
    col + size <= cols &&
    row + size <= rows
  );
};

const buildCollisionTokensWithoutGroup = (tokens = {}, groupIds = []) => {
  const groupSet = new Set((groupIds ?? []).map(String));

  return Object.fromEntries(
    Object.entries(tokens ?? {})
      .filter(([id]) => !groupSet.has(String(id)))
  );
};

export function useTokenDrag({ campaignId, getLayout }) {
  const dragRef = useRef(null);

  const startTokenDrag = useCallback((token) => {
    const layout = getLayout();
    const tokenId = getTokenId(token);

    if (!tokenId) return;

    const {
      selectedTokenIds,
      tokens,
    } = useMapStore.getState();

    const currentSelection = (selectedTokenIds ?? []).map(String);
    const isDraggingSelectedGroup =
      currentSelection.length > 1 &&
      currentSelection.includes(tokenId);

    const groupTokenIds = isDraggingSelectedGroup
      ? currentSelection
      : [tokenId];

    const groupOrigins = groupTokenIds
      .map((id) => tokens[String(id)] ?? (sameId(id, tokenId) ? token : null))
      .filter(Boolean)
      .map((item) => ({
        tokenId: getTokenId(item),
        originCol: Number(item.col ?? 0),
        originRow: Number(item.row ?? 0),
        offsetCol: Number(item.col ?? 0) - Number(token.col ?? 0),
        offsetRow: Number(item.row ?? 0) - Number(token.row ?? 0),
      }))
      .filter((item) => item.tokenId);

    if (!isDraggingSelectedGroup) {
      useMapStore.getState().selectToken(tokenId);
    }

    dragRef.current = {
      tokenId,
      isGroupDrag: isDraggingSelectedGroup,
      groupTokenIds,
      groupOrigins,
      col: token.col,
      row: token.row,
      originCol: token.col,
      originRow: token.row,
      collisionPreview: isDraggingSelectedGroup
        ? {
            valid: true,
            isGroup: true,
            tokenId,
            tokenIds: groupTokenIds,
            reason: 'group-drag',
            message: 'Movimiento grupal',
          }
        : null,
      fromX: layout ? layout.offsetX + (token.col + 0.5) * layout.cellW : 0,
      fromY: layout ? layout.offsetY + (token.row + 0.5) * layout.cellH : 0,
    };
  }, [getLayout]);

  const updateSingleTokenDrag = useCallback((wx, wy) => {
    const { activeMap, tokens } = useMapStore.getState();
    const layout = getLayout();

    if (!activeMap || !layout) return true;

    const token = tokens[dragRef.current.tokenId];
    if (!token) return true;

    const request = dragToRequest(
      wx,
      wy,
      token,
      layout,
      activeMap.walls ?? [],
      activeMap.openings ?? []
    );

    const result = resolveRequest(request);

    const collisionPreview = getTokenCollisionPreview({
      token,
      col: result.col,
      row: result.row,
      tokens,
    });

    useMapStore.getState().moveToken(
      dragRef.current.tokenId,
      result.col,
      result.row
    );

    dragRef.current.col = result.col;
    dragRef.current.row = result.row;
    dragRef.current.collisionPreview = collisionPreview;

    return true;
  }, [getLayout]);

  const updateGroupTokenDrag = useCallback((wx, wy) => {
    const { activeMap, tokens } = useMapStore.getState();
    const layout = getLayout();

    if (!activeMap || !layout) return true;

    const drag = dragRef.current;
    const anchorToken = tokens[drag.tokenId];

    if (!anchorToken) return true;

    const request = dragToRequest(
      wx,
      wy,
      anchorToken,
      layout,
      activeMap.walls ?? [],
      activeMap.openings ?? []
    );

    const result = resolveRequest(request);

    const deltaCol = Number(result.col ?? 0) - Number(drag.originCol ?? 0);
    const deltaRow = Number(result.row ?? 0) - Number(drag.originRow ?? 0);

    const groupIds = (drag.groupTokenIds ?? []).map(String);
    const externalTokens = buildCollisionTokensWithoutGroup(tokens, groupIds);

    const proposals = (drag.groupOrigins ?? [])
      .map((origin) => {
        const token = tokens[String(origin.tokenId)];

        if (!token) return null;

        return {
          token,
          tokenId: String(origin.tokenId),
          col: Number(origin.originCol ?? 0) + deltaCol,
          row: Number(origin.originRow ?? 0) + deltaRow,
        };
      })
      .filter(Boolean);

    const outOfBounds = proposals.some(({ token, col, row }) => {
      return !isInMapBounds(token, col, row, activeMap);
    });

    const blockedByToken = proposals.some(({ token, col, row }) => {
      const preview = getTokenCollisionPreview({
        token,
        col,
        row,
        tokens: externalTokens,
      });

      return preview?.valid === false;
    });

    if (outOfBounds || blockedByToken) {
      drag.collisionPreview = {
        valid: false,
        isGroup: true,
        tokenId: drag.tokenId,
        tokenIds: groupIds,
        reason: outOfBounds
          ? 'group-out-of-bounds'
          : 'group-token-collision',
        message: outOfBounds
          ? 'Grupo fuera del mapa'
          : 'Grupo bloqueado',
      };

      return true;
    }

    proposals.forEach(({ tokenId, col, row }) => {
      useMapStore.getState().moveToken(
        tokenId,
        col,
        row
      );
    });

    drag.col = result.col;
    drag.row = result.row;
    drag.collisionPreview = {
      valid: true,
      isGroup: true,
      tokenId: drag.tokenId,
      tokenIds: groupIds,
      reason: 'group-drag',
      message: 'Movimiento grupal',
    };

    return true;
  }, [getLayout]);

  const updateTokenDrag = useCallback((wx, wy) => {
    if (!dragRef.current) return false;

    if (dragRef.current.isGroupDrag) {
      return updateGroupTokenDrag(wx, wy);
    }

    return updateSingleTokenDrag(wx, wy);
  }, [
    updateGroupTokenDrag,
    updateSingleTokenDrag,
  ]);

  const endTokenDrag = useCallback(() => {
    if (!dragRef.current) return false;

    const drag = dragRef.current;

    if (drag.isGroupDrag) {
      const {
        groupOrigins,
        collisionPreview,
      } = drag;

      if (collisionPreview?.valid === false) {
        (groupOrigins ?? []).forEach((origin) => {
          useMapStore.getState().moveToken(
            origin.tokenId,
            origin.originCol,
            origin.originRow
          );
        });
      } else {
        const { tokens } = useMapStore.getState();

        (groupOrigins ?? []).forEach((origin) => {
          const token = tokens[String(origin.tokenId)];
          if (!token) return;

          const nextCol = Number(token.col ?? origin.originCol);
          const nextRow = Number(token.row ?? origin.originRow);

          if (
            nextCol === Number(origin.originCol) &&
            nextRow === Number(origin.originRow)
          ) {
            return;
          }

          emitTokenMove(
            campaignId,
            origin.tokenId,
            nextCol,
            nextRow
          );
        });
      }

      dragRef.current = null;
      return true;
    }

    const {
      tokenId,
      col,
      row,
      originCol,
      originRow,
      collisionPreview,
    } = drag;

    if (collisionPreview?.valid === false) {
      useMapStore.getState().moveToken(tokenId, originCol, originRow);
    } else {
      emitTokenMove(campaignId, tokenId, col, row);
    }

    dragRef.current = null;
    return true;
  }, [campaignId]);

  const cancelTokenDrag = useCallback(() => {
    if (dragRef.current?.isGroupDrag) {
      (dragRef.current.groupOrigins ?? []).forEach((origin) => {
        useMapStore.getState().moveToken(
          origin.tokenId,
          origin.originCol,
          origin.originRow
        );
      });
    }

    dragRef.current = null;
  }, []);

  return {
    dragRef,
    startTokenDrag,
    updateTokenDrag,
    endTokenDrag,
    cancelTokenDrag,
  };
}
