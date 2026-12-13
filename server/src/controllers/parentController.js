const { Parent, FeeInvoice, BookLoan, Assignment, Submission, Announcement } = require('../models');
const { ok } = require('../utils/apiResponse');
const { assertStudentAccess } = require('../middleware/rbac');
const { computeStudentAttendance, computeReportCard } = require('../services/classroomService');

async function getChildren(req, res, next) {
  try {
    const parent = await Parent.findOne({ user: req.user._id }).populate({
      path: 'children',
      populate: [
        { path: 'user', select: 'name email avatarUrl' },
        { path: 'class', select: 'name course semester section' },
        { path: 'department', select: 'name code' },
      ],
    });
    return ok(res, parent?.children || []);
  } catch (err) {
    return next(err);
  }
}

async function getChildSummary(req, res, next) {
  try {
    const student = await assertStudentAccess(req.user, req.params.id, { allowTeacher: false });
    await student.populate([
      { path: 'user', select: 'name email avatarUrl' },
      { path: 'class', select: 'name course semester section' },
      { path: 'department', select: 'name code' },
    ]);

    const [attendance, reportCard, invoices, loans, assignments, announcements] = await Promise.all([
      computeStudentAttendance(student._id),
      computeReportCard(student._id),
      FeeInvoice.find({ student: student._id }).sort({ dueDate: 1 }),
      BookLoan.find({ student: student._id, status: { $in: ['issued', 'overdue'] } }).populate('book', 'title authors'),
      Assignment.find({ class: student.class._id }).populate('subject', 'name code').sort({ dueDate: 1 }),
      Announcement.find({
        publishAt: { $lte: new Date() },
        $or: [
          { 'audience.type': 'all' },
          { 'audience.type': 'parents', 'audience.classes': { $size: 0 } },
          { 'audience.classes': student.class._id, 'audience.type': { $in: ['class', 'parents'] } },
        ],
      })
        .sort({ isPinned: -1, publishAt: -1 })
        .limit(8),
    ]);

    const submissions = await Submission.find({ student: student._id });
    const subMap = new Map(submissions.map((s) => [String(s.assignment), s]));
    const assignmentsWithStatus = assignments.map((a) => ({
      ...a.toObject(),
      submission: subMap.get(String(a._id)) || null,
    }));

    const dueAmount = invoices
      .filter((i) => ['unpaid', 'partial', 'overdue'].includes(i.status))
      .reduce((sum, i) => sum + i.balance, 0);

    return ok(res, {
      student,
      attendance,
      reportCard,
      dues: {
        totalDue: dueAmount,
        invoicesCount: invoices.length,
        overdueCount: invoices.filter((i) => i.status === 'overdue').length,
      },
      library: {
        activeLoans: loans,
        overdueCount: loans.filter((l) => l.status === 'overdue').length,
      },
      assignments: assignmentsWithStatus,
      announcements,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getChildren, getChildSummary };
