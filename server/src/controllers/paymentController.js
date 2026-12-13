const crypto = require('crypto');
const env = require('../config/env');
const { FeeInvoice, Payment, Receipt, Refund, WebhookEvent, Student, Parent } = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { assertStudentAccess } = require('../middleware/rbac');
const {
  createGatewayOrder,
  signCheckout,
  verifyCheckoutSignature,
  signWebhookBody,
  verifyWebhookSignature,
} = require('../services/paymentGatewayService');
const { settleSuccessfulPayment } = require('../services/paymentSettlementService');
const { generateReceiptBuffer } = require('../services/receiptPdfService');
const { recordAudit } = require('../utils/auditLog');
const { notifyUsers } = require('../services/notificationService');

async function createOrder(req, res, next) {
  try {
    const { invoices: selections, idempotencyKey } = req.body;
    if (!idempotencyKey) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'idempotencyKey is required'));
    }

    const existing = await Payment.findOne({ idempotencyKey });
    if (existing) {
      return ok(
        res,
        {
          payment: existing,
          order: {
            id: existing.gateway?.orderId,
            amount: Math.round(existing.amount * 100),
            amountInr: existing.amount,
            currency: existing.currency,
            gatewayName: existing.gateway?.name || 'simulator',
            keyId: env.razorpayKeyId || 'rzp_test_simulator',
          },
        },
        'Existing payment order returned'
      );
    }

    if (!Array.isArray(selections) || selections.length === 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Select at least one invoice'));
    }

    const invoiceDocs = await FeeInvoice.find({
      _id: { $in: selections.map((s) => s.invoiceId) },
    });
    if (invoiceDocs.length !== selections.length) {
      return next(new AppError(404, 'NOT_FOUND', 'One or more invoices not found'));
    }

    const studentId = String(invoiceDocs[0].student);
    for (const inv of invoiceDocs) {
      if (String(inv.student) !== studentId) {
        return next(new AppError(400, 'MIXED_STUDENTS', 'All invoices in one order must belong to one student'));
      }
      await assertStudentAccess(req.user, inv.student, { allowTeacher: false, allowAccounts: false });
      if (!['unpaid', 'partial', 'overdue'].includes(inv.status) || inv.balance <= 0) {
        return next(new AppError(400, 'INVOICE_NOT_PAYABLE', `Invoice ${inv.invoiceNo} has no payable balance`));
      }
    }

    // Server-side authoritative amount calculation
    let totalAmount = 0;
    const lineAllocations = [];
    for (const sel of selections) {
      const inv = invoiceDocs.find((d) => String(d._id) === String(sel.invoiceId));
      let payAmt = inv.balance;
      if (sel.amount !== undefined && sel.amount !== null) {
        const requested = Number(sel.amount);
        if (!Number.isFinite(requested) || requested <= 0 || requested > inv.balance) {
          return next(new AppError(400, 'INVALID_AMOUNT', `Invalid amount for invoice ${inv.invoiceNo}`));
        }
        if (requested < inv.balance && !inv.allowPartPayment) {
          return next(new AppError(400, 'PART_PAYMENT_DISABLED', `Partial payment disabled for ${inv.invoiceNo}`));
        }
        payAmt = requested;
      }
      totalAmount += payAmt;
      lineAllocations.push({ invoice: inv._id, amount: payAmt });
    }

    const order = await createGatewayOrder({
      amountInr: totalAmount,
      receipt: `rcpt_${Date.now()}`,
    });

    const payment = await Payment.create({
      invoices: lineAllocations,
      payer: req.user._id,
      student: studentId,
      amount: totalAmount,
      currency: env.paymentCurrency,
      mode: 'online',
      gateway: {
        name: order.gatewayName,
        orderId: order.id,
        rawStatus: 'created',
      },
      idempotencyKey,
      status: 'initiated',
    });

    return ok(res, { payment, order }, 'Payment order created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function verifyPayment(req, res, next) {
  try {
    const { orderId, paymentId, signature, method = 'upi' } = req.body;
    const valid = verifyCheckoutSignature({ orderId, paymentId, signature });
    if (!valid) {
      return next(new AppError(401, 'INVALID_SIGNATURE', 'Payment signature verification failed'));
    }

    const payment = await Payment.findOne({ 'gateway.orderId': orderId });
    if (!payment) return next(new AppError(404, 'NOT_FOUND', 'Payment order not found'));

    const settled = await settleSuccessfulPayment({
      paymentId: payment._id,
      gatewayPaymentId: paymentId,
      method,
      signature,
      rawStatus: 'verified',
    });

    return ok(res, settled, 'Payment verified and settled');
  } catch (err) {
    return next(err);
  }
}

async function handleWebhook(req, res, next) {
  try {
    const sig = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body);
    if (!verifyWebhookSignature(rawBody, sig)) {
      return next(new AppError(401, 'INVALID_SIGNATURE', 'Invalid webhook signature'));
    }

    const { eventId, event, payload } = req.body;
    const evtKey = eventId || `${event}:${payload?.orderId}:${payload?.paymentId}`;
    const existingEvt = await WebhookEvent.findOne({ eventId: evtKey });
    if (existingEvt) {
      return ok(res, { duplicate: true }, 'Webhook already processed');
    }

    await WebhookEvent.create({
      eventId: evtKey,
      type: event || 'payment.captured',
      payload,
      signatureValid: true,
    });

    const payment = await Payment.findOne({ 'gateway.orderId': payload?.orderId });
    if (payment) {
      if (event === 'payment.failed') {
        payment.status = 'failed';
        payment.failureReason = payload?.reason || 'Payment declined by bank/gateway';
        payment.gateway.rawStatus = 'failed';
        await payment.save();
      } else if (event === 'payment.pending') {
        payment.status = 'pending';
        payment.gateway.rawStatus = 'pending';
        await payment.save();
      } else {
        await settleSuccessfulPayment({
          paymentId: payment._id,
          gatewayPaymentId: payload?.paymentId,
          method: payload?.method || 'upi',
          signature: sig,
          rawStatus: 'captured',
        });
      }
    }

    return ok(res, { processed: true }, 'Webhook processed');
  } catch (err) {
    return next(err);
  }
}

async function simulateCheckoutAction(req, res, next) {
  try {
    const { orderId, outcome = 'success', method = 'upi' } = req.body;
    const payment = await Payment.findOne({ 'gateway.orderId': orderId });
    if (!payment) return next(new AppError(404, 'NOT_FOUND', 'Payment order not found'));

    await assertStudentAccess(req.user, payment.student, { allowTeacher: false, allowAccounts: true });

    if (outcome === 'failed') {
      payment.status = 'failed';
      payment.failureReason = 'Simulated payment failure (insufficient funds / cancelled)';
      payment.gateway.rawStatus = 'failed';
      await payment.save();
      return ok(res, { payment }, 'Payment marked failed');
    }

    if (outcome === 'pending') {
      payment.status = 'pending';
      payment.gateway.method = method;
      payment.gateway.rawStatus = 'pending';
      await payment.save();
      return ok(res, { payment }, 'Payment is pending confirmation');
    }

    const gatewayPaymentId = `pay_sim_${crypto.randomBytes(6).toString('hex')}`;
    const signature = signCheckout({ orderId, paymentId: gatewayPaymentId });
    const eventPayload = {
      eventId: `evt_sim_${crypto.randomBytes(6).toString('hex')}`,
      event: 'payment.captured',
      payload: { orderId, paymentId: gatewayPaymentId, method },
    };
    const raw = JSON.stringify(eventPayload);
    const webhookSig = signWebhookBody(raw);

    await WebhookEvent.create({
      eventId: eventPayload.eventId,
      type: eventPayload.event,
      payload: eventPayload.payload,
      signatureValid: verifyWebhookSignature(raw, webhookSig),
    });

    const settled = await settleSuccessfulPayment({
      paymentId: payment._id,
      gatewayPaymentId,
      method,
      signature,
      rawStatus: 'captured',
    });

    return ok(res, settled, 'Simulated payment captured');
  } catch (err) {
    return next(err);
  }
}

async function recordOfflinePayment(req, res, next) {
  try {
    const { invoiceId, amount, mode, referenceNo = '' } = req.body;
    const inv = await FeeInvoice.findById(invoiceId);
    if (!inv) return next(new AppError(404, 'NOT_FOUND', 'Invoice not found'));

    const payAmount = Number(amount);
    if (!Number.isFinite(payAmount) || payAmount <= 0 || payAmount > inv.balance) {
      return next(new AppError(400, 'INVALID_AMOUNT', 'Payment amount exceeds invoice balance'));
    }

    const payment = await Payment.create({
      invoices: [{ invoice: inv._id, amount: payAmount }],
      payer: req.user._id,
      student: inv.student,
      amount: payAmount,
      currency: env.paymentCurrency,
      mode,
      idempotencyKey: `offline_${inv._id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      status: 'initiated',
      recordedBy: req.user._id,
      referenceNo,
    });

    const settled = await settleSuccessfulPayment({
      paymentId: payment._id,
      gatewayPaymentId: referenceNo || `OFFLINE-${Date.now()}`,
      method: mode,
      rawStatus: 'offline_recorded',
    });

    await recordAudit({
      actor: req.user._id,
      action: 'OFFLINE_PAYMENT_RECORDED',
      entity: 'Payment',
      entityId: payment._id,
      after: { amount: payAmount, mode, referenceNo, invoiceId },
      ip: req.ip,
    });

    return ok(res, settled, 'Offline payment recorded', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listPayments(req, res, next) {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
    }

    if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      if (!student) return ok(res, []);
      filter.student = student._id;
    } else if (req.user.role === 'parent') {
      if (req.query.student) {
        const student = await assertStudentAccess(req.user, req.query.student, { allowTeacher: false });
        filter.student = student._id;
      } else {
        const parent = await Parent.findOne({ user: req.user._id });
        filter.student = { $in: parent?.children || [] };
      }
    } else if (req.query.student) {
      filter.student = req.query.student;
    }

    const payments = await Payment.find(filter)
      .populate({
        path: 'student',
        populate: { path: 'user', select: 'name email' },
      })
      .populate('receipt')
      .populate('invoices.invoice', 'invoiceNo totalAmount')
      .sort({ createdAt: -1 });

    return ok(res, payments);
  } catch (err) {
    return next(err);
  }
}

async function downloadReceiptPdf(req, res, next) {
  try {
    const payment = await Payment.findById(req.params.id).populate('receipt');
    if (!payment) return next(new AppError(404, 'NOT_FOUND', 'Payment not found'));

    await assertStudentAccess(req.user, payment.student, {
      allowTeacher: false,
      allowAccounts: true,
    });

    let receipt = payment.receipt;
    if (!receipt) {
      receipt = await Receipt.findOne({ payment: payment._id });
    }
    if (!receipt) {
      return next(new AppError(400, 'NO_RECEIPT', 'Receipt is only available for completed payments'));
    }

    const [student, invoices] = await Promise.all([
      Student.findById(payment.student).populate('user', 'name email'),
      FeeInvoice.find({ _id: { $in: payment.invoices.map((i) => i.invoice) } }),
    ]);

    const pdfBuffer = await generateReceiptBuffer({ receipt, payment, student, invoices });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${receipt.receiptNo}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

async function issueRefund(req, res, next) {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return next(new AppError(404, 'NOT_FOUND', 'Payment not found'));
    if (!['success', 'partially_refunded'].includes(payment.status)) {
      return next(new AppError(400, 'NOT_REFUNDABLE', 'Only successful payments can be refunded'));
    }

    const { amount, reason } = req.body;
    if (!reason || !reason.trim()) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Refund reason is required'));
    }
    const refundAmt = Number(amount);
    if (!Number.isFinite(refundAmt) || refundAmt <= 0 || refundAmt > payment.amount) {
      return next(new AppError(400, 'INVALID_AMOUNT', 'Invalid refund amount'));
    }

    const refund = await Refund.create({
      payment: payment._id,
      amount: refundAmt,
      reason,
      gatewayRefundId: `rfnd_${Date.now()}`,
      status: 'processed',
      initiatedBy: req.user._id,
      processedAt: new Date(),
    });

    const beforeStatus = payment.status;
    payment.status = refundAmt === payment.amount ? 'refunded' : 'partially_refunded';
    await payment.save();

    await recordAudit({
      actor: req.user._id,
      action: 'PAYMENT_REFUNDED',
      entity: 'Payment',
      entityId: payment._id,
      before: { status: beforeStatus },
      after: { status: payment.status, refundAmt, reason },
      ip: req.ip,
    });

    const st = await Student.findById(payment.student).populate('parents', 'user');
    if (st) {
      await notifyUsers([st.user, ...(st.parents || []).map((p) => p.user)], {
        type: 'payment_refund',
        title: 'Fee Refund Processed',
        body: `A refund of INR ${refundAmt.toLocaleString('en-IN')} has been processed (${reason}).`,
        link: '/fees',
      });
    }

    return ok(res, refund, 'Refund processed', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createOrder,
  verifyPayment,
  handleWebhook,
  simulateCheckoutAction,
  recordOfflinePayment,
  listPayments,
  downloadReceiptPdf,
  issueRefund,
};
