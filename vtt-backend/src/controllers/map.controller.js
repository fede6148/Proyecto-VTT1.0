// ── src/controllers/map.controller.js ─────────────────────────
/**
 * CRUD de mapas dentro de una campaña.
 *
 * GET    /api/campaigns/:campaignId/maps                        → listar mapas
 * POST   /api/campaigns/:campaignId/maps                        → crear mapa
 * GET    /api/campaigns/:campaignId/maps/:mapId                 → obtener mapa completo
 * PATCH  /api/campaigns/:campaignId/maps/:mapId                 → actualizar mapa
 * DELETE /api/campaigns/:campaignId/maps/:mapId                 → eliminar mapa
 * POST   /api/campaigns/:campaignId/maps/:mapId/activate        → activar mapa en sesión
 * PATCH  /api/campaigns/:campaignId/maps/:mapId/obstacles       → actualizar capa de obstáculos
 * GET    /api/campaigns/:campaignId/maps/:mapId/export          → exportar escena como JSON
 */

const Map  = require('../models/Map');
const perm = require('../services/permission.service');

// Helper: emite un evento a todos los clientes de la campaña (sin lanzar si socket no está listo)
function emitToCampaign(campaignId, event, payload) {
  try {
    const { getIO } = require('../config/socket');
    getIO().to(`campaign:${campaignId}`).emit(event, payload);
  } catch { /* socket no inicializado en tests */ }
}

// ─── Listar mapas de una campaña ───────────────────────────────
exports.list = async (req, res) => {
  const { campaignId } = req.params;

  const isMember = await perm.isMember(req.user.id, campaignId);
  if (!isMember) return res.status(403).json({ error: 'Not a member' });

  // Los jugadores no reciben la capa de obstáculos ni la fog completa
  const isGM   = await perm.isGMOf(req.user.id, campaignId);
  const select = isGM ? '-fogGrid' : '-fogGrid -obstacles';

  const maps = await Map.find({ campaignId })
    .select(select)
    .lean();

  res.json({ maps });
};

// ─── Obtener mapa completo ─────────────────────────────────────
exports.getOne = async (req, res) => {
  const { campaignId, mapId } = req.params;

  const isMember = await perm.isMember(req.user.id, campaignId);
  if (!isMember) return res.status(403).json({ error: 'Not a member' });

  const isGM = await perm.isGMOf(req.user.id, campaignId);
  const map  = await Map.findOne({ _id: mapId, campaignId }).lean();
  if (!map) return res.status(404).json({ error: 'Map not found' });

  // Serializar Buffers a arrays para JSON
  const payload = {
    ...map,
    fogGrid:   Array.from(new Uint8Array(map.fogGrid   ?? [])),
    obstacles: isGM
      ? Array.from(new Uint8Array(map.obstacles ?? []))
      : undefined,   // jugadores no ven obstáculos
  };

  res.json({ map: payload });
};

// ─── Crear mapa ────────────────────────────────────────────────
exports.create = async (req, res) => {
  const { campaignId } = req.params;

  const isGM = await perm.isGMOf(req.user.id, campaignId);
  if (!isGM) return res.status(403).json({ error: 'GM only' });

  const {
    name,
    cols = 30,
    rows = 20,
    cellSize = 64,
    imageUrl,
    staticLights,
    lights,
    spawnCol,
    spawnRow,
    spawn,
    settings,
  } = req.body;

  if (!name?.trim()) return res.status(400).json({ error: 'Map name is required' });

  const size = cols * rows;

  const defaultSpawn = {
    col: Math.max(0, Math.floor(Number(cols) / 2)),
    row: Math.max(0, Math.floor(Number(rows) / 2)),
  };

  const resolvedSpawn = {
    col: Number.isFinite(Number(spawnCol ?? spawn?.col ?? settings?.spawn?.col))
      ? Number(spawnCol ?? spawn?.col ?? settings?.spawn?.col)
      : defaultSpawn.col,
    row: Number.isFinite(Number(spawnRow ?? spawn?.row ?? settings?.spawn?.row))
      ? Number(spawnRow ?? spawn?.row ?? settings?.spawn?.row)
      : defaultSpawn.row,
  };

  const map  = await Map.create({
    campaignId,
    name:         name.trim(),
    cols,
    rows,
    cellSize,
    imageUrl:     imageUrl ?? null,
    spawnCol:     resolvedSpawn.col,
    spawnRow:     resolvedSpawn.row,
    settings: {
      ...(settings ?? {}),
      spawn: resolvedSpawn,
    },
    obstacles:    Buffer.alloc(size, 0),
    fogGrid:      Buffer.alloc(size, 0),
    staticLights: staticLights ?? [],
    lights:       lights ?? staticLights ?? [],
    walls:        [],
    drawings:     [],
  });

  res.status(201).json({ map: { ...map.toObject(), fogGrid: [], obstacles: [] } });
};

// ─── Actualizar mapa ───────────────────────────────────────────
exports.update = async (req, res) => {
  const { campaignId, mapId } = req.params;

  const isGM = await perm.isGMOf(req.user.id, campaignId);
  if (!isGM) return res.status(403).json({ error: 'GM only' });

  const {
    name, imageUrl, cellSize, staticLights, lights,
    cols, rows, imageOffsetX, imageOffsetY,
    walls, drawings, settings,
    spawnCol, spawnRow, spawn,
  } = req.body;

  const update = {};

  if (name         !== undefined) update.name         = name.trim();
  if (imageUrl     !== undefined) update.imageUrl     = imageUrl;
  if (cellSize     !== undefined) update.cellSize     = cellSize;
  if (staticLights !== undefined) update.staticLights = staticLights;
  if (lights       !== undefined) update.lights       = lights;
  if (cols         !== undefined) update.cols         = cols;
  if (rows         !== undefined) update.rows         = rows;
  if (imageOffsetX !== undefined) update.imageOffsetX = imageOffsetX;
  if (imageOffsetY !== undefined) update.imageOffsetY = imageOffsetY;
  if (walls        !== undefined) update.walls        = walls;
  if (drawings     !== undefined) update.drawings     = drawings;

  const incomingSpawnCol = spawnCol ?? spawn?.col ?? settings?.spawn?.col;
  const incomingSpawnRow = spawnRow ?? spawn?.row ?? settings?.spawn?.row;

  if (incomingSpawnCol !== undefined) {
    update.spawnCol = Number(incomingSpawnCol);
    update['settings.spawn.col'] = Number(incomingSpawnCol);
  }

  if (incomingSpawnRow !== undefined) {
    update.spawnRow = Number(incomingSpawnRow);
    update['settings.spawn.row'] = Number(incomingSpawnRow);
  }

  // settings se mergea campo a campo para no pisar defaults no enviados
  if (settings !== undefined) {
    if (settings.darkness    !== undefined) update['settings.darkness']    = settings.darkness;
    if (settings.globalLight !== undefined) update['settings.globalLight'] = settings.globalLight;
    if (settings.gridColor   !== undefined) update['settings.gridColor']   = settings.gridColor;
    if (settings.gridEnabled !== undefined) update['settings.gridEnabled'] = settings.gridEnabled;
    if (settings.spawn?.col  !== undefined) {
      update.spawnCol = Number(settings.spawn.col);
      update['settings.spawn.col'] = Number(settings.spawn.col);
    }
    if (settings.spawn?.row  !== undefined) {
      update.spawnRow = Number(settings.spawn.row);
      update['settings.spawn.row'] = Number(settings.spawn.row);
    }
  }

  // Si cambian las dimensiones, redimensionar fogGrid y obstacles
  const dimsChanged = cols !== undefined || rows !== undefined;
  if (dimsChanged) {
    const current = await Map.findOne({ _id: mapId, campaignId }, 'cols rows');
    if (current) {
      const newCols = cols ?? current.cols;
      const newRows = rows ?? current.rows;
      const newSize = newCols * newRows;
      update.fogGrid   = Buffer.alloc(newSize, 0);
      update.obstacles = Buffer.alloc(newSize, 0);
    }
  }

  const map = await Map.findOneAndUpdate(
    { _id: mapId, campaignId },
    { $set: update },
    { new: true, select: '-fogGrid -obstacles' }
  );
  if (!map) return res.status(404).json({ error: 'Map not found' });

  // ── Fix Opción B: sincronizar grilla en tiempo real ───────────
  // Si se actualizaron cols/rows/imageOffset/settings, notificar a
  // todos los clientes conectados para que no tengan que recargar.
  const needsSync = dimsChanged
    || imageOffsetX !== undefined
    || imageOffsetY !== undefined
    || settings     !== undefined
    || cellSize     !== undefined
    || spawnCol     !== undefined
    || spawnRow     !== undefined
    || spawn        !== undefined;

  if (needsSync) {
    emitToCampaign(campaignId, 'map:updated', {
      mapId:       map._id,
      cols:        map.cols,
      rows:        map.rows,
      cellSize:    map.cellSize,
      imageOffsetX: map.imageOffsetX,
      imageOffsetY: map.imageOffsetY,
      spawnCol:    map.spawnCol,
      spawnRow:    map.spawnRow,
      settings:    map.settings,
    });
  }

  res.json({ map });
};

// ─── Eliminar mapa ─────────────────────────────────────────────
exports.remove = async (req, res) => {
  const { campaignId, mapId } = req.params;

  const isGM = await perm.isGMOf(req.user.id, campaignId);
  if (!isGM) return res.status(403).json({ error: 'GM only' });

  const map = await Map.findOneAndDelete({ _id: mapId, campaignId });
  if (!map) return res.status(404).json({ error: 'Map not found' });

  res.json({ message: 'Map deleted' });
};

// ─── Activar mapa en la sesión ────────────────────────────────
// Solo un mapa puede estar activo a la vez por campaña
exports.activate = async (req, res) => {
  const { campaignId, mapId } = req.params;

  const isGM = await perm.isGMOf(req.user.id, campaignId);
  if (!isGM) return res.status(403).json({ error: 'GM only' });

  // Desactivar todos, activar el elegido
  await Map.updateMany({ campaignId }, { $set: { isActive: false } });
  const map = await Map.findOneAndUpdate(
    { _id: mapId, campaignId },
    { $set: { isActive: true } },
    { new: true, select: '-fogGrid -obstacles' }
  );
  if (!map) return res.status(404).json({ error: 'Map not found' });

  emitToCampaign(campaignId, 'map:activated', { mapId: map._id, name: map.name });

  res.json({ map });
};

// ─── Actualizar capa de obstáculos ────────────────────────────
// El GM dibuja las paredes; se recibe el array completo
exports.updateObstacles = async (req, res) => {
  const { campaignId, mapId } = req.params;

  const isGM = await perm.isGMOf(req.user.id, campaignId);
  if (!isGM) return res.status(403).json({ error: 'GM only' });

  const { obstacles } = req.body;  // array de 0s y 1s, longitud = cols*rows
  if (!Array.isArray(obstacles)) {
    return res.status(400).json({ error: 'obstacles must be an array' });
  }

  const map = await Map.findOne({ _id: mapId, campaignId }, 'cols rows');
  if (!map) return res.status(404).json({ error: 'Map not found' });

  if (obstacles.length !== map.cols * map.rows) {
    return res.status(400).json({
      error: `obstacles length must be ${map.cols * map.rows} (cols × rows)`,
    });
  }

  await Map.findByIdAndUpdate(mapId, {
    $set: { obstacles: Buffer.from(new Uint8Array(obstacles)) },
  });

  res.json({ message: 'Obstacles updated', total: obstacles.length });
};

// ─── Exportar escena como JSON (Fase 1.2) ─────────────────────
// Descarga un snapshot completo de la escena incluyendo walls,
// drawings, settings y fog. Los tokens no se incluyen (snapshot
// separado si se necesita).
exports.exportScene = async (req, res) => {
  const { campaignId, mapId } = req.params;

  const isGM = await perm.isGMOf(req.user.id, campaignId);
  if (!isGM) return res.status(403).json({ error: 'GM only' });

  const map = await Map.findOne({ _id: mapId, campaignId }).lean();
  if (!map) return res.status(404).json({ error: 'Map not found' });

  const scene = {
    version:      1,
    exportedAt:   new Date().toISOString(),
    name:         map.name,
    cols:         map.cols,
    rows:         map.rows,
    cellSize:     map.cellSize,
    imageUrl:     map.imageUrl ?? null,
    imageOffsetX: map.imageOffsetX,
    imageOffsetY: map.imageOffsetY,
    settings:     map.settings,
    walls:        map.walls    ?? [],
    drawings:     map.drawings ?? [],
    staticLights: map.staticLights ?? [],
    lights:        map.lights ?? map.staticLights ?? [],
    fogGrid:      Array.from(new Uint8Array(map.fogGrid   ?? [])),
    obstacles:    Array.from(new Uint8Array(map.obstacles ?? [])),
  };

  const filename = `${map.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.vttscene`;

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.json(scene);
};
