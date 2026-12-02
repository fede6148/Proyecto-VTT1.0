const router = require('express').Router({ mergeParams: true });
const ctrl   = require('../controllers/map.controller');
const { requireAuth }                              = require('../middleware/auth.middleware');
const { requireCampaignMember, requireCampaignGM } = require('../middleware/role.middleware');
const { asyncHandler }                             = require('../middleware/error.middleware');
const { validate, validateParams, schemas }        = require('../middleware/validate.middleware');

router.use(requireAuth, requireCampaignMember);

router.get ('/',                                                          asyncHandler(ctrl.list));
router.post('/',     requireCampaignGM, validate(schemas.createMap),     asyncHandler(ctrl.create));
router.get ('/:mapId',                                                    asyncHandler(ctrl.getOne));
router.patch('/:mapId', requireCampaignGM, validate(schemas.updateMap),  asyncHandler(ctrl.update));
router.delete('/:mapId', requireCampaignGM,                              asyncHandler(ctrl.remove));
router.post('/:mapId/activate', requireCampaignGM,                       asyncHandler(ctrl.activate));
router.patch('/:mapId/obstacles', requireCampaignGM, validate(schemas.updateObstacles), asyncHandler(ctrl.updateObstacles));

// Fase 1.2 — Export de escena como .vttscene (JSON)
router.get('/:mapId/export', requireCampaignGM,                          asyncHandler(ctrl.exportScene));

module.exports = router;
