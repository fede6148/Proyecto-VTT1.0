const { z } = require('zod');

exports.validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.issues.map(e => ({
      field:   e.path.join('.'),
      message: e.message,
    }));
    return res.status(400).json({ error: 'Validation failed', details: errors });
  }
  req.body = result.data;
  next();
};

exports.validateParams = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) {
    return res.status(400).json({ error: 'Invalid parameters' });
  }
  req.params = result.data;
  next();
};

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID format');

// ─── Schema para un segmento de pared ─────────────────────────
const wallSchema = z.object({
  id:   z.string().min(1),
  x1:   z.number(),
  y1:   z.number(),
  x2:   z.number(),
  y2:   z.number(),
  door: z.boolean().optional().default(false),
});

// ─── Schema para un dibujo libre ──────────────────────────────
const drawingSchema = z.object({
  id:     z.string().min(1),
  type:   z.enum(['line', 'rect', 'circle', 'freehand']).optional().default('line'),
  points: z.array(z.number()).min(2),
  color:  z.string().optional().default('#ff0000'),
  width:  z.number().int().min(1).max(20).optional().default(2),
});

// ─── Schema para settings de escena ───────────────────────────
const settingsSchema = z.object({
  darkness:    z.number().min(0).max(1).optional(),
  globalLight: z.boolean().optional(),
  gridColor:   z.string().optional(),
  gridEnabled: z.boolean().optional(),
}).optional();

exports.schemas = {
  register: z.object({
    username: z.string().min(3,'Username must be at least 3 characters').max(30).regex(/^[a-zA-Z0-9_-]+$/,'Username: only letters, numbers, _ and -'),
    email:    z.string().email('Invalid email').toLowerCase(),
    password: z.string().min(8,'Password must be at least 8 characters').max(128),
  }),

  login: z.object({
    email:    z.string().email('Invalid email').toLowerCase(),
    password: z.string().min(1,'Password required'),
  }),

  refresh: z.object({
    refreshToken: z.string().min(1,'Refresh token required'),
  }),

  changePassword: z.object({
    currentPassword: z.string().min(1),
    newPassword:     z.string().min(8,'New password must be at least 8 characters'),
  }),

  createCampaign: z.object({
    name:        z.string().min(2,'Name too short').max(80).trim(),
    description: z.string().max(1000).optional().default(''),
    system:      z.enum(['dnd5e','pf2e','coc','custom']).optional().default('dnd5e'),
    settings:    z.object({
      allowPlayerMapControl: z.boolean().optional().default(false),
      diceInPublic:          z.boolean().optional().default(true),
      maxPlayers:            z.number().int().min(2).max(20).optional().default(6),
    }).optional().default({}),
  }),

  updateCampaign: z.object({
    name:        z.string().min(2).max(80).trim().optional(),
    description: z.string().max(1000).optional(),
    coverUrl:    z.string().url().optional().nullable(),
    settings:    z.object({
      allowPlayerMapControl: z.boolean().optional(),
      diceInPublic:          z.boolean().optional(),
      maxPlayers:            z.number().int().min(2).max(20).optional(),
    }).optional(),
  }),

  joinCampaign: z.object({
    inviteCode: z.string().length(6,'Invalid invite code').transform(s => s.toUpperCase()),
  }),

  addSession: z.object({
    date:      z.string().min(1),
    summary:   z.string().max(2000).optional().default(''),
    xpAwarded: z.number().int().min(0).optional().default(0),
  }),

  createMap: z.object({
    name:     z.string().min(1).max(80).trim(),
    cols:     z.number().int().min(5).max(200).optional().default(30),
    rows:     z.number().int().min(5).max(200).optional().default(20),
    cellSize: z.number().int().min(16).max(256).optional().default(64),
    imageUrl: z.string().url().optional().nullable(),
    staticLights: z.array(z.any()).optional().default([]),
  }),

  updateMap: z.object({
    name:         z.string().min(1).max(80).trim().optional(),
    imageUrl:     z.string().url().optional().nullable(),
    cellSize:     z.number().int().min(16).max(256).optional(),
    staticLights: z.array(z.any()).optional(),
    cols:         z.number().int().min(1).max(200).optional(),
    rows:         z.number().int().min(1).max(200).optional(),
    imageOffsetX: z.number().optional(),
    imageOffsetY: z.number().optional(),
    walls:        z.array(wallSchema).optional(),
    drawings:     z.array(drawingSchema).optional(),
    settings:     settingsSchema,
  }),

  updateObstacles: z.object({
    obstacles: z.array(z.union([z.literal(0), z.literal(1)])).min(1),
  }),

  params: {
    campaignId:  z.object({ campaignId:  objectId }),
    mapId:       z.object({ campaignId:  objectId, mapId:       objectId }),
    characterId: z.object({ campaignId:  objectId, characterId: objectId }),
    assetId:     z.object({ campaignId:  objectId, assetId:     objectId }),
    userId:      z.object({ campaignId:  objectId, userId:      objectId }),
  },
};
