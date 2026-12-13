const express = require('express');
const ctrl = require('../controllers/paymentController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();

// Signed webhook (no JWT; HMAC signature verified in controller)
router.post('/webhook', ctrl.handleWebhook);

router.use(requireAuth);
router.post('/orders', requireRole('student', 'parent'), ctrl.createOrder);
router.post('/verify', requireRole('student', 'parent'), ctrl.verifyPayment);
router.post('/simulate', requireRole('student', 'parent', 'accounts', 'admin'), ctrl.simulateCheckoutAction);
router.post('/offline', requireRole('accounts', 'admin'), ctrl.recordOfflinePayment);
router.get('/', requireRole('student', 'parent', 'accounts', 'admin'), ctrl.listPayments);
router.get('/:id/receipt', requireRole('student', 'parent', 'accounts', 'admin'), ctrl.downloadReceiptPdf);
router.post('/:id/refund', requireRole('accounts', 'admin'), ctrl.issueRefund);

module.exports = router;
