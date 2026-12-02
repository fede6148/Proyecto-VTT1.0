/**
 * role.middleware.js
 *
 * Complementa a auth.middleware.js con verificaciones de rol
 * que necesitan contexto de campaña (no solo el rol global del usuario).
 *
 * Diferencia clave:
 *   auth.middleware → verifica el JWT y el rol GLOBAL (player / gm / admin)
 *   role.middleware → verifica el rol DENTRO DE UNA CAMPAÑA (owner / gm / player)
 *
 * Siempre usar DESPUÉS de requireAuth.
 */

const perm = require('../services/permission.service');

/**
 * Requiere que el usuario sea GM (owner o gm) en la campaña.
 * El campaignId se lee de req.params.campaignId por defecto.
 *
 * Uso:
 *   router.post('/:campaignId/maps', requireAuth, requireCampaignGM, ctrl.create)
 */
exports.requireCampaignGM = async (req, res, next) => {
  try {
    const campaignId = req.params.campaignId;
    if (!campaignId) {
      return res.status(400).json({ error: 'campaignId param required' });
    }

    const isGM = await perm.isGMOf(req.user.id, campaignId);
    if (!isGM) {
      return res.status(403).json({ error: 'GM access required for this action' });
    }

    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Requiere que el usuario sea miembro activo de la campaña.
 *
 * Uso:
 *   router.get('/:campaignId/assets', requireAuth, requireCampaignMember, ctrl.list)
 */
exports.requireCampaignMember = async (req, res, next) => {
  try {
    const campaignId = req.params.campaignId;
    if (!campaignId) {
      return res.status(400).json({ error: 'campaignId param required' });
    }

    const isMember = await perm.isMember(req.user.id, campaignId);
    if (!isMember) {
      return res.status(403).json({ error: 'You are not a member of this campaign' });
    }

    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Requiere rol global de admin (para rutas de administración del sistema).
 * Usa el rol del JWT, sin consultar DB.
 *
 * Uso:
 *   router.get('/admin/users', requireAuth, requireAdmin, adminCtrl.listUsers)
 */
exports.requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};