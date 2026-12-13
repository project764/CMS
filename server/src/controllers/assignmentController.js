const { Assignment, Submission, Student, Teacher, Parent } = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { assertStudentAccess } = require('../middleware/rbac');
const { notifyUser } = require('../services/notificationService');

async function createAssignment(req, res, next) {
  try {
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (!teacher && req.user.role !== 'admin') {
      return next(new AppError(403, 'FORBIDDEN', 'Teacher profile required'));
    }

    const attachments = (req.files || []).map((f) => ({
      url: `/uploads/${f.filename}`,
      name: f.originalname,
      size: f.size,
    }));

    const rubric =
      typeof req.body.rubric === 'string' ? JSON.parse(req.body.rubric) : req.body.rubric || [];

    const item = await Assignment.create({
      title: req.body.title,
      description: req.body.description || '',
      subject: req.body.subjectId,
      class: req.body.classId,
      teacher: teacher?._id || req.body.teacherId,
      dueDate: new Date(req.body.dueDate),
      maxMarks: Number(req.body.maxMarks),
      attachments,
      rubric,
    });

    return ok(res, item, 'Assignment created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listAssignments(req, res, next) {
  try {
    const filter = {};
    let targetStudent = null;

    if (req.user.role === 'teacher') {
      const teacher = await Teacher.findOne({ user: req.user._id });
      if (teacher) filter.teacher = teacher._id;
    } else if (req.user.role === 'student') {
      targetStudent = await Student.findOne({ user: req.user._id });
      if (targetStudent) filter.class = targetStudent.class;
    } else if (req.user.role === 'parent') {
      if (req.query.studentId) {
        targetStudent = await assertStudentAccess(req.user, req.query.studentId, { allowTeacher: false });
      } else {
        const parent = await Parent.findOne({ user: req.user._id }).populate('children');
        targetStudent = parent?.children?.[0] || null;
      }
      if (targetStudent) filter.class = targetStudent.class;
    }

    if (req.query.subjectId) filter.subject = req.query.subjectId;

    const assignments = await Assignment.find(filter)
      .populate('subject', 'name code')
      .populate('class', 'name')
      .populate({ path: 'teacher', populate: { path: 'user', select: 'name' } })
      .sort({ dueDate: 1 });

    if (targetStudent) {
      const subs = await Submission.find({
        student: targetStudent._id,
        assignment: { $in: assignments.map((a) => a._id) },
      });
      const subMap = new Map(subs.map((s) => [String(s.assignment), s]));
      const enriched = assignments.map((a) => ({
        ...a.toObject(),
        mySubmission: subMap.get(String(a._id)) || null,
      }));
      return ok(res, enriched);
    }

    return ok(res, assignments);
  } catch (err) {
    return next(err);
  }
}

async function getAssignment(req, res, next) {
  try {
    const item = await Assignment.findById(req.params.id)
      .populate('subject', 'name code')
      .populate('class', 'name')
      .populate({ path: 'teacher', populate: { path: 'user', select: 'name' } });
    if (!item) return next(new AppError(404, 'NOT_FOUND', 'Assignment not found'));

    let mySubmission = null;
    if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      if (student) {
        mySubmission = await Submission.findOne({ assignment: item._id, student: student._id });
      }
    }
    return ok(res, { ...item.toObject(), mySubmission });
  } catch (err) {
    return next(err);
  }
}

async function submitAssignment(req, res, next) {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) return next(new AppError(403, 'FORBIDDEN', 'Student profile required'));

    const assignment = await Assignment.findById(req.params.id).populate('teacher');
    if (!assignment) return next(new AppError(404, 'NOT_FOUND', 'Assignment not found'));
    if (String(assignment.class) !== String(student.class)) {
      return next(new AppError(403, 'FORBIDDEN', 'Assignment is not for your class'));
    }

    const files = (req.files || []).map((f) => ({
      url: `/uploads/${f.filename}`,
      name: f.originalname,
      size: f.size,
    }));

    const now = new Date();
    const isLate = now > new Date(assignment.dueDate);

    const existing = await Submission.findOne({ assignment: assignment._id, student: student._id });
    if (existing) {
      if (existing.status === 'graded') {
        return next(new AppError(400, 'ALREADY_GRADED', 'Cannot resubmit after grading'));
      }
      existing.text = req.body.text ?? existing.text;
      if (files.length > 0) existing.files = files;
      existing.submittedAt = now;
      existing.isLate = isLate;
      await existing.save();
      return ok(res, existing, 'Assignment resubmitted');
    }

    const submission = await Submission.create({
      assignment: assignment._id,
      student: student._id,
      files,
      text: req.body.text || '',
      submittedAt: now,
      isLate,
    });

    if (assignment.teacher?.user) {
      await notifyUser({
        userId: assignment.teacher.user,
        type: 'assignment_submitted',
        title: 'New Assignment Submission',
        body: `Roll ${student.rollNo} submitted "${assignment.title}".`,
        link: '/teacher/assignments',
      });
    }

    return ok(res, submission, 'Assignment submitted', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listSubmissions(req, res, next) {
  try {
    const submissions = await Submission.find({ assignment: req.params.id })
      .populate({ path: 'student', populate: { path: 'user', select: 'name email' } })
      .sort({ submittedAt: -1 });
    return ok(res, submissions);
  } catch (err) {
    return next(err);
  }
}

async function gradeSubmission(req, res, next) {
  try {
    const submission = await Submission.findById(req.params.id).populate('assignment student');
    if (!submission) return next(new AppError(404, 'NOT_FOUND', 'Submission not found'));

    submission.marks = Number(req.body.marks);
    submission.feedback = req.body.feedback || '';
    submission.gradedBy = req.user._id;
    submission.gradedAt = new Date();
    submission.status = 'graded';
    await submission.save();

    if (submission.student?.user) {
      await notifyUser({
        userId: submission.student.user,
        type: 'assignment_graded',
        title: 'Assignment Graded',
        body: `"${submission.assignment?.title}" graded: ${submission.marks}/${submission.assignment?.maxMarks}`,
        link: '/student/assignments',
      });
    }

    return ok(res, submission, 'Submission graded');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAssignment,
  listAssignments,
  getAssignment,
  submitAssignment,
  listSubmissions,
  gradeSubmission,
};
