/**
 * permission.service.js
 *
 * Árbitro central de permisos. Toda verificación de "¿puede X hacer Y?"
 * pasa por aquí, tanto desde controllers REST como desde sockets.
 *
 * Roles en el contexto de una campaña:
 *   owner  → creó la campaña (es el GM principal)
 *   gm     → GM adicional invitado por el owner
 *   player → jugador normal
 *
 * El campo role en User es el rol global (player/gm/admin).
 * El campo role en CampaignMember es el rol dentro de esa campaña.
 */

const Campaign  = require('../models/campaign');
const Token     = require('../models/token');
const Character = require('../models/character');

// ─── Helpers internos ─────────────────────────────────────────────────────────

/**
 * Devuelve el membership del usuario en la campaña, o null si no pertenece.
 * members: [{ userId, role: 'owner'|'gm'|'player' }]
 */
const getMembership = async (userId, campaignId) => {
  const campaign = await Campaign.findById(campaignId, 'members').lean();
  if (!campaign) return null;
  return campaign.members.find(m => m.userId.toString() === userId.toString())
    ?? null;
};

/** true si el usuario es owner o gm en la campaña */
const isGM = (membership) =>
  membership && ['owner', 'gm'].includes(membership.role);

// ─── API pública ──────────────────────────────────────────────────────────────

/**
 * ¿El usuario pertenece a esta campaña?
 */
exports.isMember = async (userId, campaignId) => {
  const m = await getMembership(userId, campaignId);
  return m !== null;
};

/**
 * ¿El usuario es GM (owner o gm) en esta campaña?
 */
exports.isGMOf = async (userId, campaignId) => {
  const m = await getMembership(userId, campaignId);
  return isGM(m);
};

/**
 * ¿El usuario puede mover este token?
 *
 * Reglas:
 *   - El GM puede mover cualquier token de su campaña.
 *   - Un jugador solo puede mover tokens cuyo ownerId sea él mismo.
 */
exports.canMoveToken = async (userId, campaignId, tokenId) => {
  const membership = await getMembership(userId, campaignId);
  if (!membership) return false;
  if (isGM(membership)) return true;

  const token = await Token.findById(
    tokenId,
    'ownerId characterId campaignId'
  ).lean();

  if (!token) return false;
  if (token.campaignId.toString() !== campaignId.toString()) return false;

  if (token.ownerId?.toString() === userId.toString()) return true;

  if (token.characterId) {
    const character = await Character.findById(
      token.characterId,
      'ownerId campaignId'
    ).lean();

    if (
      character &&
      character.campaignId.toString() === campaignId.toString() &&
      character.ownerId.toString() === userId.toString()
    ) {
      return true;
    }
  }

  return false;
};

/**
 * ¿El usuario puede editar este personaje?
 *
 * Reglas:
 *   - El GM puede editar cualquier personaje de la campaña.
 *   - Un jugador solo puede editar sus propios personajes.
 */
exports.canEditCharacter = async (userId, campaignId, characterId) => {
  const membership = await getMembership(userId, campaignId);
  if (!membership) return false;
  if (isGM(membership)) return true;

  const character = await Character.findById(characterId, 'ownerId').lean();
  if (!character) return false;

  return character.ownerId.toString() === userId.toString();
};

/**
 * ¿El usuario puede ver este personaje?
 *
 * Reglas:
 *   - Cualquier miembro de la campaña puede ver personajes no privados.
 *   - Los personajes privados (isPrivate: true) solo los ve el dueño y el GM.
 */
exports.canViewCharacter = async (userId, campaignId, characterId) => {
  const membership = await getMembership(userId, campaignId);
  if (!membership) return false;

  const character = await Character.findById(
    characterId, 'ownerId isPrivate'
  ).lean();
  if (!character) return false;

  if (!character.isPrivate) return true;
  if (isGM(membership))     return true;

  return character.ownerId.toString() === userId.toString();
};

/**
 * ¿El usuario puede administrar la campaña?
 * (invitar jugadores, cambiar configuración, eliminar campaña)
 *
 * Solo el owner puede hacerlo.
 */
exports.canAdminCampaign = async (userId, campaignId) => {
  const membership = await getMembership(userId, campaignId);
  return membership?.role === 'owner';
};

/**
 * ¿El usuario puede subir assets a esta campaña?
 *
 * Cualquier miembro puede subir, pero solo el GM puede subir
 * imágenes de mapas (type: 'map').
 */
exports.canUploadAsset = async (userId, campaignId, assetType) => {
  const membership = await getMembership(userId, campaignId);
  if (!membership) return false;
  if (assetType === 'map' && !isGM(membership)) return false;
  return true;
};

/**
 * Middleware factory para rutas REST.
 * Uso: router.patch('/:id', requireAuth, permissions.gmOnly('campaignId'), ...)
 *
 * El parámetro campaignIdParam indica de dónde sacar el campaignId:
 *   'params'  → req.params.campaignId  (default)
 *   'body'    → req.body.campaignId
 *   'query'   → req.query.campaignId
 */
exports.gmOnly = (source = 'params') => async (req, res, next) => {
  const campaignId = req[source]?.campaignId ?? req.params?.campaignId;
  const allowed    = await exports.isGMOf(req.user.id, campaignId);
  if (!allowed) return res.status(403).json({ error: 'GM only' });
  next();
};

exports.memberOnly = (source = 'params') => async (req, res, next) => {
  const campaignId = req[source]?.campaignId ?? req.params?.campaignId;
  const allowed    = await exports.isMember(req.user.id, campaignId);
  if (!allowed) return res.status(403).json({ error: 'Not a member of this campaign' });
  next();
};