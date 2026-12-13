const express = require('express');
const { z } = require('zod');
const ctrl = require('../controllers/attendanceController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth);

router.get('/teacher-courses', requireRole('teacher'), ctrl.getTeacherCourses);
router.get('/sessions/new', requireRole('teacher', 'admin'), ctrl.getNewSessionRoster);
router.post(
  '/sessions',
  requireRole('teacher', 'admin'),
  validate(
    z.object({
      classId: z.string(),
      subjectId: z.string(),
      date: z.string(),
      period: z.coerce.number().min(1).default(1),
      teacherId: z.string().optional(),
      records: z.array(
        z.object({
          student: z.string(),
          status: z.enum(['present', 'absent', 'late', 'excused']),
          remark: z.string().optional(),
        })
      ),
    })
  ),
  ctrl.createSession
);
router.put(
  '/sessions/:id',
  requireRole('teacher', 'admin'),
  validate(
    z.object({
      records: z.array(
        z.object({
          student: z.string(),
          status: z.enum(['present', 'absent', 'late', 'excused']),
          remark: z.string().optional(),
        })
      ),
    })
  ),
  ctrl.updateSession
);
router.get('/class/:classId', requireRole('teacher', 'admin'), ctrl.getClassHistory);
router.get(
  '/student/:studentId',
  requireRole('student', 'parent', 'teacher', 'admin'),
  ctrl.getStudentSummary
);

module.exports = router;
