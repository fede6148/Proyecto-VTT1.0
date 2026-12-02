// ── src/routes/encounter.routes.js ────────────────────────────
const router = require('express').Router({ mergeParams: true });

const ctrl = require('../controllers/encounter.controller');

const { requireAuth } = require('../middleware/auth.middleware');
const {
  requireCampaignMember,
  requireCampaignGM,
} = require('../middleware/role.middleware');

const { asyncHandler } = require('../middleware/error.middleware');

router.use(requireAuth, requireCampaignMember);

router.get(
  '/',
  asyncHandler(ctrl.listEncounters)
);

router.post(
  '/',
  requireCampaignGM,
  asyncHandler(ctrl.createEncounter)
);

router.patch(
  '/:encounterId',
  requireCampaignGM,
  asyncHandler(ctrl.updateEncounter)
);

router.delete(
  '/:encounterId',
  requireCampaignGM,
  asyncHandler(ctrl.deleteEncounter)
);

module.exports = router;