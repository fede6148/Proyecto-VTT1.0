const router  = require('express').Router({ mergeParams: true });
const ctrl    = require('../controllers/asset.controller');
const { requireAuth }  = require('../middleware/auth.middleware');
const { asyncHandler } = require('../middleware/error.middleware');
const uploadMiddleware = require('../middleware/upload.middleware');

router.use(requireAuth);

router.post('/', (req, res, next) => {
  const type = req.query.type || 'other';
  uploadMiddleware.upload(type)(req, res, next);
}, asyncHandler(ctrl.upload));

router.get ('/',            asyncHandler(ctrl.list));
router.delete('/:assetId',  asyncHandler(ctrl.remove));

module.exports = router;