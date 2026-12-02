const router = require('express').Router({ mergeParams: true });
const ctrl   = require('../controllers/character.controller');
const { requireAuth }  = require('../middleware/auth.middleware');
const { asyncHandler } = require('../middleware/error.middleware');

router.use(requireAuth);

router.get ('/',               asyncHandler(ctrl.list));
router.post('/',               asyncHandler(ctrl.create));
router.get ('/:characterId',   asyncHandler(ctrl.getOne));
router.patch('/:characterId',  asyncHandler(ctrl.update));
router.post('/:characterId/log', asyncHandler(ctrl.addLog));
router.delete('/:characterId', asyncHandler(ctrl.remove));

module.exports = router;