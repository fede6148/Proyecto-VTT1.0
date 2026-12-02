// ── src/canvas/renderers/token.renderer.js ─────────────────────

const CONDITION_ICONS = {
  poisoned: '☠',
  paralyzed: '⚡',
  stunned: '💫',
  unconscious: '💀',
  invisible: '👻',
  frightened: '😱',
  prone: '⬇',
  restrained: '🔗',
  blinded: '🙈',
  charmed: '💕',
  dying: '❤️',
  dead: '☠',
};

function drawCurrentTurnHighlight(ctx, cx, cy, r, label = 'Turno') {
  const pulse =
    0.5 + Math.sin(performance.now() / 180) * 0.5;

  const outerR = r + 8 + pulse * 3;
  const midR = r + 4;

  ctx.save();

  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(240,192,64,${0.28 + pulse * 0.24})`;
  ctx.lineWidth = 5;
  ctx.shadowColor = 'rgba(240,192,64,0.9)';
  ctx.shadowBlur = 18 + pulse * 10;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, midR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,236,170,0.95)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 5]);
  ctx.lineDashOffset = -performance.now() / 90;
  ctx.stroke();
  ctx.setLineDash([]);

  const badgeW = 44;
  const badgeH = 16;
  const badgeX = cx - badgeW / 2;
  const badgeY = cy - r - 23;

  ctx.shadowBlur = 10;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.fillStyle = 'rgba(20,16,10,0.92)';
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(240,192,64,0.72)';
  ctx.lineWidth = 1;
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
  ctx.stroke();

  ctx.fillStyle = '#f0c040';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, badgeY + badgeH / 2 + 0.5);

  ctx.restore();
}

function drawMultiSelectHighlight(ctx, cx, cy, r) {
  ctx.save();

  ctx.beginPath();
  ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(96,165,250,0.55)';
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(96,165,250,0.72)';
  ctx.shadowBlur = 12;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(191,219,254,0.92)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = performance.now() / 120;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawPrimarySelectionHighlight(ctx, cx, cy, r) {
  ctx.save();

  ctx.beginPath();
  ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(240,192,64,0.5)';
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(240,192,64,0.7)';
  ctx.shadowBlur = 12;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,236,170,0.9)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 4]);
  ctx.lineDashOffset = -performance.now() / 120;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawGroupDragBadge(ctx, cx, cy, r, message, invalid = false) {
  const text = message || (invalid ? 'Bloqueado' : 'Grupo');
  const badgeW = Math.max(62, text.length * 6 + 18);
  const badgeH = 17;
  const badgeX = cx - badgeW / 2;
  const badgeY = cy + r + 7;

  ctx.save();

  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = invalid
    ? 'rgba(70,12,18,0.94)'
    : 'rgba(12,32,58,0.92)';

  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = invalid
    ? 'rgba(248,113,113,0.82)'
    : 'rgba(96,165,250,0.78)';
  ctx.lineWidth = 1;
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
  ctx.stroke();

  ctx.fillStyle = invalid ? '#fecaca' : '#bfdbfe';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, badgeY + badgeH / 2 + 0.5);

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);

  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawToken(
  ctx,
  token,
  cellW,
  cellH,
  offsetX,
  offsetY,
  isSelected,
  getImage,
  collisionPreview = null,
  isCurrentTurn = false,
  isMultiSelected = false
) {
  const size = Math.max(1, token.sizeInCells ?? 1);
  const x = offsetX + token.col * cellW;
  const y = offsetY + token.row * cellH;
  const w = cellW * size;
  const h = cellH * size;
  const pad = 4;

  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2 - pad;

  const isHiddenForPlayers = token.isVisible === false;

  const tokenId = String(token._id ?? token.id ?? '');

  const previewTokenIds = Array.isArray(collisionPreview?.tokenIds)
    ? collisionPreview.tokenIds.map(String)
    : [];

  const isPreviewToken =
    Boolean(collisionPreview?.tokenId) &&
    String(collisionPreview.tokenId) === tokenId;

  const isGroupPreviewToken =
    Boolean(collisionPreview?.isGroup) &&
    previewTokenIds.includes(tokenId);

  const isAnyPreviewToken =
    isPreviewToken || isGroupPreviewToken;

  const previewInvalid =
    isAnyPreviewToken && collisionPreview.valid === false;

  ctx.save();

  if (isMultiSelected && !isSelected) {
    drawMultiSelectHighlight(ctx, cx, cy, r);
  }

  if (isSelected && !isCurrentTurn) {
    drawPrimarySelectionHighlight(ctx, cx, cy, r);
  }

  if (isCurrentTurn) {
    drawCurrentTurnHighlight(ctx, cx, cy, r, 'Turno');
  }

  if (isHiddenForPlayers) {
    ctx.globalAlpha = 0.5;
  }

  const tokenImg = getImage(token.imageUrl ?? null);

  if (tokenImg?.ready) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      tokenImg.img,
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2
    );
    ctx.restore();
  } else {
    ctx.fillStyle = token.isPlayerToken
      ? 'rgba(42,42,90,0.9)'
      : 'rgba(60,20,20,0.9)';

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(232,232,240,0.85)';
    ctx.font = `bold ${Math.floor(Math.min(w, h) * 0.35)}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((token.name?.[0] ?? '?').toUpperCase(), cx, cy);
    ctx.textBaseline = 'alphabetic';
  }

  // ── Collision preview: sólo se dibuja cuando el movimiento es inválido.
  // El movimiento válido no muestra preview verde por defecto.
  if (previewInvalid) {
    ctx.save();

    ctx.fillStyle = 'rgba(239,68,68,0.25)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 5]);
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.setLineDash([]);

    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);

  if (isHiddenForPlayers) {
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
  } else if (previewInvalid) {
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
  } else if (isCurrentTurn) {
    ctx.strokeStyle = '#f0c040';
    ctx.lineWidth = 4;
  } else if (isSelected) {
    ctx.strokeStyle = '#f0c040';
    ctx.lineWidth = 3.5;
  } else if (isMultiSelected) {
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 3;
  } else {
    ctx.strokeStyle = token.isPlayerToken
      ? 'rgba(96,165,250,0.8)'
      : 'rgba(248,113,113,0.6)';

    ctx.lineWidth = 1.5;
  }

  ctx.stroke();
  ctx.setLineDash([]);

  if (isHiddenForPlayers) {
    ctx.font = `bold ${Math.floor(Math.min(w, h) * 0.28)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('🚫', cx + r * 0.55, cy - r * 0.55);
    ctx.textBaseline = 'alphabetic';
  }

  if (previewInvalid) {
    ctx.font = `bold ${Math.floor(Math.min(w, h) * 0.32)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('✕', cx, cy);
    ctx.textBaseline = 'alphabetic';
  }

  if (token.hp?.max > 0) {
    drawHpBar(ctx, token.hp, x + pad, y + h - 10, w - pad * 2);
  }

  const label = token.name?.length > 10
    ? `${token.name.slice(0, 9)}…`
    : token.name ?? '';

  ctx.fillStyle = 'rgba(232,232,240,0.9)';
  ctx.font = `bold ${Math.max(8, Math.floor(cellH * 0.14))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, cx, y + h + 13);

  if (token.conditions?.length > 0) {
    ctx.font = `${Math.max(8, Math.floor(cellH * 0.18))}px serif`;
    ctx.textAlign = 'left';

    token.conditions.slice(0, 3).forEach((condition, i) => {
      ctx.fillText(
        CONDITION_ICONS[condition] ?? '●',
        x + pad + i * 16,
        y + pad + 14
      );
    });
  }

  ctx.restore();
}

function drawHpBar(ctx, hp, x, y, w) {
  const ratio = Math.max(0, Math.min(1, hp.current / hp.max));

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y, w, 4);

  ctx.fillStyle = ratio > 0.5
    ? '#4ade80'
    : ratio > 0.25
      ? '#facc15'
      : '#f87171';

  ctx.fillRect(x, y, w * ratio, 4);
}