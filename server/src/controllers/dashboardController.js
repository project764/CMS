const {
  Teacher,
  Student,
  Parent,
  TimetableEntry,
  AttendanceSession,
  Assignment,
  Submission,
  Announcement,
  FeeInvoice,
  BookLoan,
} = require('../models');
const { ok } = require('../utils/apiResponse');
const { computeStudentAttendance, computeReportCard } = require('../services/classroomService');

function startOfToday() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function teacherDashboard(req, res, next) {
  try {
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (!teacher) return ok(res, { lessonsToday: [], pendingAttendance: [], ungradedCount: 0, announcements: [] });

    const dow = new Date().getDay();
    const lessonsToday = await TimetableEntry.find({ teacher: teacher._id, dayOfWeek: dow })
      .populate('class', 'name')
      .populate('subject', 'name code')
      .sort({ startTime: 1 });

    const today = startOfToday();
    const submittedToday = await AttendanceSession.find({ teacher: teacher._id, date: today });
    const submittedKeys = new Set(submittedToday.map((s) => `${s.class}-${s.subject}-${s.period}`));
    const pendingAttendance = lessonsToday.filter(
      (l) => !submittedKeys.has(`${l.class?._id}-${l.subject?._id}-${l.period}`)
    );

    const myAssignments = await Assignment.find({ teacher: teacher._id }).select('_id');
    const ungradedCount = await Submission.countDocuments({
      assignment: { $in: myAssignments.map((a) => a._id) },
      status: 'submitted',
    });

    const announcements = await Announcement.find({ publishAt: { $lte: new Date() } })
      .populate('author', 'name')
      .sort({ isPinned: -1, publishAt: -1 })
      .limit(5);

    return ok(res, { lessonsToday, pendingAttendance, ungradedCount, announcements });
  } catch (err) {
    return next(err);
  }
}

async function studentDashboard(req, res, next) {
  try {
    const student = await Student.findOne({ user: req.user._id }).populate('class department');
    if (!student) return ok(res, {});

    const dow = new Date().getDay();
    const [lessonsToday, attendance, reportCard, assignments, announcements, invoices, loans] =
      await Promise.all([
        TimetableEntry.find({ class: student.class._id, dayOfWeek: dow })
          .populate('subject', 'name code')
          .populate({ path: 'teacher', populate: { path: 'user', select: 'name' } })
          .sort({ startTime: 1 }),
        computeStudentAttendance(student._id),
        computeReportCard(student._id),
        Assignment.find({ class: student.class._id }).populate('subject', 'name code').sort({ dueDate: 1 }),
        Announcement.find({
          publishAt: { $lte: new Date() },
          $or: [
            { 'audience.type': 'all' },
            { 'audience.type': 'students', 'audience.classes': { $size: 0 } },
            { 'audience.classes': student.class._id, 'audience.type': { $in: ['class', 'students'] } },
          ],
        })
          .sort({ isPinned: -1, publishAt: -1 })
          .limit(5),
        FeeInvoice.find({ student: student._id, status: { $in: ['unpaid', 'partial', 'overdue'] } }),
        BookLoan.find({ student: student._id, status: { $in: ['issued', 'overdue'] } }).populate('book', 'title'),
      ]);

    const subs = await Submission.find({ student: student._id });
    const subSet = new Set(subs.map((s) => String(s.assignment)));
    const dueWork = assignments.filter((a) => !subSet.has(String(a._id))).slice(0, 5);
    const totalDueFees = invoices.reduce((sum, inv) => sum + inv.balance, 0);

    return ok(res, {
      student,
      lessonsToday,
      attendance,
      reportCard,
      dueWork,
      announcements,
      totalDueFees,
      activeLoansCount: loans.length,
    });
  } catch (err) {
    return next(err);
  }
}

async function parentDashboard(req, res, next) {
  try {
    const parent = await Parent.findOne({ user: req.user._id }).populate({
      path: 'children',
      populate: [{ path: 'user', select: 'name email' }, { path: 'class', select: 'name' }],
    });
    const children = parent?.children || [];
    const selectedId = req.query.studentId || children[0]?._id;

    let selectedSummary = null;
    if (selectedId) {
      const child = children.find((c) => String(c._id) === String(selectedId));
      if (child) {
        const [attendance, reportCard, invoices, loans] = await Promise.all([
          computeStudentAttendance(child._id),
          computeReportCard(child._id),
          FeeInvoice.find({ student: child._id, status: { $in: ['unpaid', 'partial', 'overdue'] } }),
          BookLoan.find({ student: child._id, status: { $in: ['issued', 'overdue'] } }),
        ]);
        selectedSummary = {
          child,
          attendance,
          reportCard,
          totalDueFees: invoices.reduce((sum, inv) => sum + inv.balance, 0),
          activeLoansCount: loans.length,
        };
      }
    }

    const announcements = await Announcement.find({ publishAt: { $lte: new Date() } })
      .sort({ isPinned: -1, publishAt: -1 })
      .limit(5);

    return ok(res, { children, selectedSummary, announcements });
  } catch (err) {
    return next(err);
  }
}

module.exports = { teacherDashboard, studentDashboard, parentDashboard };
