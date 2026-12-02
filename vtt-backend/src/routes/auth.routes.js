const router = require('express').Router();
const ctrl   = require('../controllers/auth.controller');
const { requireAuth }  = require('../middleware/auth.middleware');
const { asyncHandler } = require('../middleware/error.middleware');
const { validate, schemas } = require('../middleware/validate.middleware');

router.post('/register', validate(schemas.register),  asyncHandler(ctrl.register));
router.post('/login',    validate(schemas.login),     asyncHandler(ctrl.login));
router.post('/refresh',  validate(schemas.refresh),   asyncHandler(ctrl.refresh));
router.post('/logout',   requireAuth,                 asyncHandler(ctrl.logout));
router.get ('/me',       requireAuth,                 asyncHandler(ctrl.me));

module.exports = router;