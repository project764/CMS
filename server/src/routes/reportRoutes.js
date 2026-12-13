const express = require('express');
const ctrl = require('../controllers/reportController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();
router.use(requireAuth, requireRole('accounts', 'admin'));

router.get('/fees/collection', ctrl.collectionReport);
router.get('/fees/defaulters', ctrl.defaultersReport);
router.get('/fees/reconciliation', ctrl.reconciliationReport);

module.exports = router;
