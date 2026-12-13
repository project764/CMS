const mongoose = require('mongoose');

const feeCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const feeStructureSchema = new mongoose.Schema(
  {
    course: { type: String, required: true, trim: true },
    semester: { type: Number, required: true },
    academicYear: { type: String, required: true },
    items: [
      {
        category: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeCategory' },
        title: { type: String, required: true },
        amount: { type: Number, required: true, min: 0 },
      },
    ],
    dueDate: { type: Date, required: true },
    lateFine: {
      type: { type: String, enum: ['flat', 'perDay'], default: 'perDay' },
      amount: { type: Number, default: 0 },
      maxCap: { type: Number, default: 0 },
    },
    allowPartPayment: { type: Boolean, default: true },
    installments: [
      {
        title: String,
        amount: Number,
        dueDate: Date,
      },
    ],
  },
  { timestamps: true }
);

const concessionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeCategory' },
    type: { type: String, enum: ['fixed', 'percent'], required: true },
    value: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

const feeInvoiceSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    academicYear: { type: String, required: true },
    items: [
      {
        category: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeCategory' },
        title: { type: String, required: true },
        amount: { type: Number, required: true },
        concession: { type: Number, default: 0 },
      },
    ],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    fine: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    balance: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['unpaid', 'partial', 'paid', 'overdue', 'cancelled', 'waived'],
      default: 'unpaid',
    },
    allowPartPayment: { type: Boolean, default: true },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
feeInvoiceSchema.index({ student: 1, status: 1 });

const paymentSchema = new mongoose.Schema(
  {
    invoices: [
      {
        invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeInvoice', required: true },
        amount: { type: Number, required: true },
      },
    ],
    payer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    mode: {
      type: String,
      enum: ['online', 'cash', 'cheque', 'dd', 'bank_transfer'],
      required: true,
    },
    gateway: {
      name: String,
      orderId: String,
      paymentId: String,
      signature: String,
      method: String,
      rawStatus: String,
    },
    idempotencyKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['initiated', 'pending', 'success', 'failed', 'refunded', 'partially_refunded'],
      default: 'initiated',
    },
    failureReason: { type: String, default: '' },
    paidAt: { type: Date, default: null },
    receipt: { type: mongoose.Schema.Types.ObjectId, ref: 'Receipt', default: null },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    referenceNo: { type: String, default: '' },
  },
  { timestamps: true }
);
paymentSchema.index({ 'gateway.orderId': 1 });

const receiptSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, required: true, unique: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    pdfUrl: { type: String, default: '' },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const refundSchema = new mongoose.Schema(
  {
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
    amount: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true },
    gatewayRefundId: { type: String, default: '' },
    status: { type: String, enum: ['initiated', 'processed', 'failed'], default: 'processed' },
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const webhookEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed },
    signatureValid: { type: Boolean, default: false },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = {
  FeeCategory: mongoose.model('FeeCategory', feeCategorySchema),
  FeeStructure: mongoose.model('FeeStructure', feeStructureSchema),
  Concession: mongoose.model('Concession', concessionSchema),
  FeeInvoice: mongoose.model('FeeInvoice', feeInvoiceSchema),
  Payment: mongoose.model('Payment', paymentSchema),
  Receipt: mongoose.model('Receipt', receiptSchema),
  Refund: mongoose.model('Refund', refundSchema),
  WebhookEvent: mongoose.model('WebhookEvent', webhookEventSchema),
};
