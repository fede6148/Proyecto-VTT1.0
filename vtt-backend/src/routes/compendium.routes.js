// ── src/routes/compendium.routes.js ───────────────────────────
const router = require('express').Router({ mergeParams: true });

const ctrl = require('../controllers/compendium.controller');

const { requireAuth } = require('../middleware/auth.middleware');
const {
  requireCampaignMember,
  requireCampaignGM,
} = require('../middleware/role.middleware');

const { asyncHandler } = require('../middleware/error.middleware');

router.use(requireAuth, requireCampaignMember);

router.get(
  '/',
  asyncHandler(ctrl.listCreatures)
);

router.post(
  '/',
  requireCampaignGM,
  asyncHandler(ctrl.createCreature)
);

router.patch(
  '/:creatureId',
  requireCampaignGM,
  asyncHandler(ctrl.updateCreature)
);

router.delete(
  '/:creatureId',
  requireCampaignGM,
  asyncHandler(ctrl.deleteCreature)
);

router.post(
  '/:creatureId/spawn',
  requireCampaignGM,
  asyncHandler(ctrl.spawnCreature)
);

module.exports = router;
