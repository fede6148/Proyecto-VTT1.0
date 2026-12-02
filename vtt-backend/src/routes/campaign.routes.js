const router = require('express').Router();
const ctrl   = require('../controllers/campaign.controller');
const { requireAuth }    = require('../middleware/auth.middleware');
const { asyncHandler }   = require('../middleware/error.middleware');
const { validate, validateParams, schemas } = require('../middleware/validate.middleware');

router.use(requireAuth);

router.get ('/',                                              asyncHandler(ctrl.list));
router.post('/',    validate(schemas.createCampaign),        asyncHandler(ctrl.create));
router.get ('/:campaignId',                                  asyncHandler(ctrl.getOne));
router.patch('/:campaignId', validate(schemas.updateCampaign), asyncHandler(ctrl.update));
router.post('/join', validate(schemas.joinCampaign),         asyncHandler(ctrl.join));
router.delete('/:campaignId/members/:userId',                asyncHandler(ctrl.removeMember));
router.post('/:campaignId/invite/regenerate',                asyncHandler(ctrl.regenerateInvite));
router.post('/:campaignId/archive',                          asyncHandler(ctrl.archive));
router.post('/:campaignId/sessions', validate(schemas.addSession), asyncHandler(ctrl.addSession));

module.exports = router;