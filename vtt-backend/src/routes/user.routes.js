const router  = require('express').Router();
const ctrl    = require('../controllers/user.controller');
const { requireAuth }  = require('../middleware/auth.middleware');
const { asyncHandler } = require('../middleware/error.middleware');
const uploadMiddleware = require('../middleware/upload.middleware');

router.use(requireAuth);

router.get  ('/me',           asyncHandler(ctrl.getMe));
router.patch('/me', uploadMiddleware.upload('token'), asyncHandler(ctrl.updateMe));
router.patch('/me/password',  asyncHandler(ctrl.changePassword));
router.delete('/me',          asyncHandler(ctrl.deleteMe));
router.get  ('/:userId/public', asyncHandler(ctrl.getPublic));

module.exports = router;