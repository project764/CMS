const env = require('../config/env');
const { FeeInvoice, Payment, Receipt, Student } = require('../models');
const { notifyUsers } = require('./notificationService');

async function generateReceiptNo() {
  const count = await Receipt.countDocuments();
  return `${env.receiptPrefix}-${new Date().getFullYear()}-${String(count + 1001).padStart(4, '0')}-${Math.floor(100 + Math.random() * 900)}`;
}

async function settleSuccessfulPayment({ paymentId, gatewayPaymentId, method = 'upi', signature = '', rawStatus = 'captured' }) {
  const payment = await Payment.findById(paymentId);
  if (!payment) return null;

  // Idempotent guard: already settled
  if (payment.status === 'success' && payment.receipt) {
    const existingReceipt = await Receipt.findById(payment.receipt);
    return { payment, receipt: existingReceipt, alreadySettled: true };
  }

  for (const item of payment.invoices) {
    const invoice = await FeeInvoice.findById(item.invoice);
    if (!invoice) continue;
    invoice.amountPaid += item.amount;
    invoice.balance = Math.max(0, invoice.totalAmount + invoice.fine - invoice.amountPaid);
    invoice.status = invoice.balance === 0 ? 'paid' : 'partial';
    await invoice.save();
  }

  payment.status = 'success';
  payment.paidAt = new Date();
  payment.gateway = {
    ...(payment.gateway || {}),
    paymentId: gatewayPaymentId || payment.gateway?.paymentId || `pay_${Date.now()}`,
    method,
    signature,
    rawStatus,
  };

  let receipt = await Receipt.findOne({ payment: payment._id });
  if (!receipt) {
    const receiptNo = await generateReceiptNo();
    receipt = await Receipt.create({
      receiptNo,
      payment: payment._id,
      student: payment.student,
      pdfUrl: `/api/v1/payments/${payment._id}/receipt`,
      issuedAt: new Date(),
    });
  }
  payment.receipt = receipt._id;
  await payment.save();

  const student = await Student.findById(payment.student).populate('parents', 'user');
  if (student) {
    const recipients = [student.user, ...(student.parents || []).map((p) => p.user)];
    await notifyUsers(recipients, {
      type: 'payment_success',
      title: 'Fee Payment Confirmed',
      body: `Payment of INR ${payment.amount.toLocaleString('en-IN')} succeeded. Receipt ${receipt.receiptNo} is ready.`,
      link: '/fees',
    });
  }

  return { payment, receipt, alreadySettled: false };
}

module.exports = { settleSuccessfulPayment, generateReceiptNo };
