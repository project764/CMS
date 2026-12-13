const express = require('express');
const ctrl = require('../controllers/parentController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();
router.use(requireAuth, requireRole('parent'));

router.get('/children', ctrl.getChildren);
router.get('/children/:id/summary', ctrl.getChildSummary);

module.exports = router;
