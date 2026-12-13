const { FeeInvoice, Payment } = require('../models');
const { ok } = require('../utils/apiResponse');
const { toCsv } = require('../utils/csv');
const { reconcilePendingPayments } = require('../jobs/reconcilePayments');

async function collectionReport(req, res, next) {
  try {
    const payments = await Payment.find({ status: { $in: ['success', 'partially_refunded'] } })
      .populate({ path: 'student', populate: { path: 'user', select: 'name' } })
      .sort({ paidAt: -1 });

    const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);
    const byMode = payments.reduce((acc, p) => {
      acc[p.mode] = (acc[p.mode] || 0) + p.amount;
      return acc;
    }, {});

    if (req.query.format === 'csv') {
      const csv = toCsv(
        [
          { key: 'date', label: 'Paid At', value: (r) => (r.paidAt ? new Date(r.paidAt).toISOString().slice(0, 10) : '') },
          { key: 'rollNo', label: 'Roll No', value: (r) => r.student?.rollNo || '' },
          { key: 'student', label: 'Student', value: (r) => r.student?.user?.name || '' },
          { key: 'mode', label: 'Mode' },
          { key: 'amount', label: 'Amount' },
          { key: 'ref', label: 'Reference', value: (r) => r.referenceNo || r.gateway?.paymentId || '' },
        ],
        payments
      );
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="fee-collection.csv"');
      return res.send(csv);
    }

    return ok(res, { totalCollected, byMode, count: payments.length, payments });
  } catch (err) {
    return next(err);
  }
}

async function defaultersReport(req, res, next) {
  try {
    const invoices = await FeeInvoice.find({
      status: { $in: ['unpaid', 'partial', 'overdue'] },
      balance: { $gt: 0 },
    })
      .populate({
        path: 'student',
        populate: [{ path: 'user', select: 'name email' }, { path: 'class', select: 'name' }],
      })
      .sort({ dueDate: 1 });

    const totalPending = invoices.reduce((sum, i) => sum + i.balance, 0);

    if (req.query.format === 'csv') {
      const csv = toCsv(
        [
          { key: 'invoiceNo', label: 'Invoice No' },
          { key: 'rollNo', label: 'Roll No', value: (r) => r.student?.rollNo || '' },
          { key: 'student', label: 'Student', value: (r) => r.student?.user?.name || '' },
          { key: 'class', label: 'Class', value: (r) => r.student?.class?.name || '' },
          { key: 'balance', label: 'Balance Due' },
          { key: 'dueDate', label: 'Due Date', value: (r) => new Date(r.dueDate).toISOString().slice(0, 10) },
          { key: 'status', label: 'Status' },
        ],
        invoices
      );
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="fee-defaulters.csv"');
      return res.send(csv);
    }

    return ok(res, { totalPending, count: invoices.length, invoices });
  } catch (err) {
    return next(err);
  }
}

async function reconciliationReport(req, res, next) {
  try {
    if (req.query.runReconcile === 'true') {
      await reconcilePendingPayments();
    }
    const onlinePayments = await Payment.find({ mode: 'online' })
      .populate({ path: 'student', populate: { path: 'user', select: 'name' } })
      .sort({ createdAt: -1 });

    const summary = {
      success: onlinePayments.filter((p) => p.status === 'success').length,
      pending: onlinePayments.filter((p) => p.status === 'pending' || p.status === 'initiated').length,
      failed: onlinePayments.filter((p) => p.status === 'failed').length,
    };

    return ok(res, { summary, payments: onlinePayments });
  } catch (err) {
    return next(err);
  }
}

module.exports = { collectionReport, defaultersReport, reconciliationReport };
