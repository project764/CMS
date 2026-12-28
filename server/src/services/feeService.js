const env = require('../config/env');
const { FeeCategory, FeeStructure, FeeInvoice, Concession, Student } = require('../models');

async function generateInvoiceNo() {
  const count = await FeeInvoice.countDocuments();
  const suffix = String(count + 1001).padStart(4, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return `${env.invoicePrefix}-${new Date().getFullYear()}-${suffix}-${rand}`;
}

function computeItemsWithConcessions(rawItems, concessions) {
  let subtotal = 0;
  let totalDiscount = 0;

  const items = rawItems.map((item) => {
    subtotal += item.amount;
    const matching = concessions.filter(
      (c) => !c.category || String(c.category) === String(item.category)
    );
    let itemDiscount = 0;
    for (const c of matching) {
      if (c.type === 'fixed') itemDiscount += c.value;
      else if (c.type === 'percent') itemDiscount += Math.round((item.amount * c.value) / 100);
    }
    itemDiscount = Math.min(itemDiscount, item.amount);
    totalDiscount += itemDiscount;
    return {
      category: item.category,
      title: item.title,
      amount: item.amount,
      concession: itemDiscount,
    };
  });

  const totalAmount = Math.max(0, subtotal - totalDiscount);
  return { items, subtotal, discount: totalDiscount, totalAmount };
}

async function createOneOffInvoice({
  studentId,
  categoryId,
  title,
  amount,
  dueDate,
  academicYear = '2026-27',
  allowPartPayment = true,
  notes = '',
  createdBy,
}) {
  const invoiceNo = await generateInvoiceNo();
  return FeeInvoice.create({
    invoiceNo,
    student: studentId,
    academicYear,
    items: [{ category: categoryId, title, amount, concession: 0 }],
    subtotal: amount,
    discount: 0,
    fine: 0,
    totalAmount: amount,
    amountPaid: 0,
    balance: amount,
    dueDate: dueDate || new Date(Date.now() + 14 * 86400000),
    status: 'unpaid',
    allowPartPayment,
    notes,
    createdBy,
  });
}

async function createLibraryFineInvoice(studentId, amount, title, actorId) {
  let cat = await FeeCategory.findOne({ code: 'LIBRARY' });
  if (!cat) {
    cat = await FeeCategory.create({
      name: 'Library Fee and Fines',
      code: 'LIBRARY',
      description: 'Library overdue and lost book fines',
    });
  }
  return createOneOffInvoice({
    studentId,
    categoryId: cat._id,
    title,
    amount,
    dueDate: new Date(Date.now() + 7 * 86400000),
    allowPartPayment: false,
    notes: 'Auto-generated from Library circulation',
    createdBy: actorId,
  });
}

async function bulkGenerateForClass({ structure, classId, createdBy }) {
  const students = await Student.find({ class: classId });
  const generated = [];

  for (const st of students) {
    const concessions = await Concession.find({ student: st._id });
    const calc = computeItemsWithConcessions(structure.items, concessions);
    const invoiceNo = await generateInvoiceNo();
    const inv = await FeeInvoice.create({
      invoiceNo,
      student: st._id,
      academicYear: structure.academicYear,
      items: calc.items,
      subtotal: calc.subtotal,
      discount: calc.discount,
      fine: 0,
      totalAmount: calc.totalAmount,
      amountPaid: 0,
      balance: calc.totalAmount,
      dueDate: structure.dueDate,
      status: calc.totalAmount === 0 ? 'paid' : 'unpaid',
      allowPartPayment: structure.allowPartPayment,
      createdBy,
    });
    generated.push(inv);
  }

  return generated;
}

async function ensureInitialInvoiceForStudent({ student, classDoc, actorId }) {
  let structure = null;
  if (classDoc?.course) {
    structure = await FeeStructure.findOne({
      course: classDoc.course,
      semester: student.semester,
    }).sort({ createdAt: -1 });
  }
  if (!structure) {
    structure = await FeeStructure.findOne({ semester: student.semester }).sort({ createdAt: -1 });
  }
  if (!structure) return null;

  const concessions = await Concession.find({ student: student._id });
  const calc = computeItemsWithConcessions(structure.items, concessions);
  const invoiceNo = await generateInvoiceNo();
  return FeeInvoice.create({
    invoiceNo,
    student: student._id,
    academicYear: structure.academicYear,
    items: calc.items,
    subtotal: calc.subtotal,
    discount: calc.discount,
    fine: 0,
    totalAmount: calc.totalAmount,
    amountPaid: 0,
    balance: calc.totalAmount,
    dueDate: structure.dueDate,
    status: calc.totalAmount === 0 ? 'paid' : 'unpaid',
    allowPartPayment: structure.allowPartPayment,
    createdBy: actorId,
  });
}

module.exports = {
  generateInvoiceNo,
  computeItemsWithConcessions,
  createOneOffInvoice,
  createLibraryFineInvoice,
  bulkGenerateForClass,
  ensureInitialInvoiceForStudent,
};
