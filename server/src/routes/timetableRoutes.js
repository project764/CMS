const express = require('express');
const { TimetableEntry, Student, Teacher, Parent } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { AppError, ok } = require('../utils/apiResponse');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.class) {
      filter.class = req.query.class;
    } else if (req.query.teacher) {
      filter.teacher = req.query.teacher;
    } else if (req.query.student) {
      const student = await Student.findById(req.query.student);
      if (!student) return next(new AppError(404, 'NOT_FOUND', 'Student not found'));
      if (req.user.role === 'parent') {
        const parent = await Parent.findOne({ user: req.user._id });
        if (!parent || !parent.children.some((c) => String(c) === String(student._id))) {
          return next(new AppError(403, 'FORBIDDEN', 'Parent not linked to student'));
        }
      }
      filter.class = student.class;
    } else if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      if (student) filter.class = student.class;
    } else if (req.user.role === 'teacher') {
      const teacher = await Teacher.findOne({ user: req.user._id });
      if (teacher) filter.teacher = teacher._id;
    }

    const entries = await TimetableEntry.find(filter)
      .populate('class', 'name course semester section')
      .populate('subject', 'name code')
      .populate({ path: 'teacher', populate: { path: 'user', select: 'name email' } })
      .sort({ dayOfWeek: 1, startTime: 1 });

    return ok(res, entries);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
