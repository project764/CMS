const express = require('express');
const ctrl = require('../controllers/feeController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();
router.use(requireAuth);

router.get('/categories', requireRole('student', 'parent', 'accounts', 'admin'), ctrl.listCategories);
router.post('/categories', requireRole('accounts', 'admin'), ctrl.createCategory);

router.get('/structures', requireRole('accounts', 'admin'), ctrl.listStructures);
router.post('/structures', requireRole('accounts', 'admin'), ctrl.createStructure);

router.post('/concessions', requireRole('accounts', 'admin'), ctrl.createConcession);

router.get('/students', requireRole('accounts', 'admin'), ctrl.listFeeStudents);
router.get('/invoices', requireRole('student', 'parent', 'accounts', 'admin'), ctrl.listInvoices);
router.get('/invoices/:id', requireRole('student', 'parent', 'accounts', 'admin'), ctrl.getInvoice);
router.post('/invoices/generate', requireRole('accounts', 'admin'), ctrl.generateInvoicesBulk);
router.post('/invoices', requireRole('accounts', 'admin'), ctrl.createSingleInvoice);
router.patch('/invoices/:id', requireRole('accounts', 'admin'), ctrl.adjustInvoice);

module.exports = router;
