const {
  FeeCategory,
  FeeStructure,
  Concession,
  FeeInvoice,
  Student,
  Parent,
} = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { assertStudentAccess } = require('../middleware/rbac');
const { createOneOffInvoice, bulkGenerateForClass } = require('../services/feeService');
const { notifyUsers } = require('../services/notificationService');
const { recordAudit } = require('../utils/auditLog');

async function listCategories(req, res, next) {
  try {
    const items = await FeeCategory.find({ isActive: true }).sort({ name: 1 });
    return ok(res, items);
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const item = await FeeCategory.create(req.body);
    return ok(res, item, 'Fee category created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listStructures(req, res, next) {
  try {
    const items = await FeeStructure.find().populate('items.category', 'name code').sort({ createdAt: -1 });
    return ok(res, items);
  } catch (err) {
    return next(err);
  }
}

async function createStructure(req, res, next) {
  try {
    const item = await FeeStructure.create(req.body);
    await recordAudit({
      actor: req.user._id,
      action: 'FEE_STRUCTURE_CREATED',
      entity: 'FeeStructure',
      entityId: item._id,
      after: item,
      ip: req.ip,
    });
    return ok(res, item, 'Fee structure created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function createConcession(req, res, next) {
  try {
    const { studentId, category, type, value, reason } = req.body;
    const item = await Concession.create({
      student: studentId,
      category: category || null,
      type,
      value,
      reason,
      approvedBy: req.user._id,
    });
    return ok(res, item, 'Concession created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listInvoices(req, res, next) {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;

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

    const invoices = await FeeInvoice.find(filter)
      .populate({
        path: 'student',
        populate: [
          { path: 'user', select: 'name email' },
          { path: 'class', select: 'name' },
        ],
      })
      .populate('items.category', 'name code')
      .sort({ dueDate: 1, createdAt: -1 });

    return ok(res, invoices);
  } catch (err) {
    return next(err);
  }
}

async function getInvoice(req, res, next) {
  try {
    const inv = await FeeInvoice.findById(req.params.id)
      .populate({
        path: 'student',
        populate: [{ path: 'user', select: 'name email' }, { path: 'class', select: 'name' }],
      })
      .populate('items.category', 'name code');
    if (!inv) return next(new AppError(404, 'NOT_FOUND', 'Invoice not found'));

    await assertStudentAccess(req.user, inv.student._id, {
      allowTeacher: false,
      allowAccounts: true,
    });
    return ok(res, inv);
  } catch (err) {
    return next(err);
  }
}

async function generateInvoicesBulk(req, res, next) {
  try {
    const { structureId, classId } = req.body;
    const structure = await FeeStructure.findById(structureId);
    if (!structure) return next(new AppError(404, 'NOT_FOUND', 'Fee structure not found'));

    const generated = await bulkGenerateForClass({
      structure,
      classId,
      createdBy: req.user._id,
    });

    for (const inv of generated) {
      const st = await Student.findById(inv.student).populate('parents', 'user');
      if (st) {
        await notifyUsers([st.user, ...(st.parents || []).map((p) => p.user)], {
          type: 'fee_invoice',
          title: 'New Fee Invoice Issued',
          body: `Invoice ${inv.invoiceNo} for INR ${inv.totalAmount.toLocaleString('en-IN')} is due by ${new Date(inv.dueDate).toLocaleDateString()}.`,
          link: '/fees',
        });
      }
    }

    return ok(res, { generatedCount: generated.length, invoices: generated }, 'Invoices generated', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function createSingleInvoice(req, res, next) {
  try {
    const { studentId, categoryId, title, amount, dueDate, academicYear, allowPartPayment, notes } = req.body;
    const inv = await createOneOffInvoice({
      studentId,
      categoryId,
      title,
      amount: Number(amount),
      dueDate: dueDate ? new Date(dueDate) : undefined,
      academicYear,
      allowPartPayment,
      notes,
      createdBy: req.user._id,
    });

    const st = await Student.findById(studentId).populate('parents', 'user');
    if (st) {
      await notifyUsers([st.user, ...(st.parents || []).map((p) => p.user)], {
        type: 'fee_invoice',
        title: 'New Fee Invoice Issued',
        body: `${title} (${inv.invoiceNo}): INR ${inv.totalAmount.toLocaleString('en-IN')}`,
        link: '/fees',
      });
    }

    return ok(res, inv, 'Invoice created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listFeeStudents(req, res, next) {
  try {
    const students = await Student.find()
      .populate('user', 'name email isActive')
      .populate('class', 'name course semester section')
      .populate('department', 'name code')
      .sort({ createdAt: -1, rollNo: 1 });
    return ok(res, students);
  } catch (err) {
    return next(err);
  }
}

async function adjustInvoice(req, res, next) {
  try {
    const inv = await FeeInvoice.findById(req.params.id);
    if (!inv) return next(new AppError(404, 'NOT_FOUND', 'Invoice not found'));

    const { status, subtotal, amount, discount, fine, dueDate, allowPartPayment, reason } = req.body;
    if (!reason || !reason.trim()) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Reason is required for invoice adjustments'));
    }

    const before = {
      status: inv.status,
      subtotal: inv.subtotal,
      discount: inv.discount,
      fine: inv.fine,
      totalAmount: inv.totalAmount,
      balance: inv.balance,
      dueDate: inv.dueDate,
      allowPartPayment: inv.allowPartPayment,
    };

    const nextSubtotal = subtotal !== undefined ? Number(subtotal) : amount !== undefined ? Number(amount) : undefined;
    if (nextSubtotal !== undefined && Number.isFinite(nextSubtotal) && nextSubtotal >= 0) {
      inv.subtotal = nextSubtotal;
    }
    if (discount !== undefined) inv.discount = Number(discount);
    if (fine !== undefined) inv.fine = Number(fine);
    if (dueDate) inv.dueDate = new Date(dueDate);
    if (allowPartPayment !== undefined) inv.allowPartPayment = Boolean(allowPartPayment);

    inv.totalAmount = Math.max(0, inv.subtotal - inv.discount);
    inv.balance = Math.max(0, inv.totalAmount + inv.fine - inv.amountPaid);

    if (status === 'waived' || status === 'cancelled') {
      inv.status = status;
      inv.balance = 0;
    } else if (inv.balance === 0) {
      inv.status = 'paid';
    } else if (status && ['unpaid', 'partial', 'overdue'].includes(status)) {
      inv.status = status;
    } else if (inv.amountPaid > 0 && inv.balance > 0) {
      inv.status = 'partial';
    } else {
      inv.status = 'unpaid';
    }
    inv.notes = `${inv.notes ? `${inv.notes} | ` : ''}${reason}`;
    await inv.save();

    await recordAudit({
      actor: req.user._id,
      action: 'INVOICE_ADJUSTED',
      entity: 'FeeInvoice',
      entityId: inv._id,
      before,
      after: {
        status: inv.status,
        subtotal: inv.subtotal,
        discount: inv.discount,
        fine: inv.fine,
        totalAmount: inv.totalAmount,
        balance: inv.balance,
        reason,
      },
      ip: req.ip,
    });

    return ok(res, inv, 'Invoice updated');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategories,
  createCategory,
  listStructures,
  createStructure,
  createConcession,
  listFeeStudents,
  listInvoices,
  getInvoice,
  generateInvoicesBulk,
  createSingleInvoice,
  adjustInvoice,
};
