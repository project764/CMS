const { Payment } = require('../models');
const { settleSuccessfulPayment } = require('../services/paymentSettlementService');

async function reconcilePendingPayments() {
  const cutoff = new Date(Date.now() - 2 * 60 * 1000);
  const pending = await Payment.find({ status: 'pending', updatedAt: { $lte: cutoff } });
  const results = [];
  for (const p of pending) {
    const settled = await settleSuccessfulPayment({
      paymentId: p._id,
      gatewayPaymentId: p.gateway?.paymentId || `pay_rec_${Date.now()}`,
      method: p.gateway?.method || 'upi',
      rawStatus: 'reconciled',
    });
    results.push(settled);
  }
  return results;
}

module.exports = { reconcilePendingPayments };
