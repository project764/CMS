const express = require('express');
const ctrl = require('../controllers/gradeController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const gradeRouter = express.Router();
gradeRouter.use(requireAuth);

gradeRouter.post('/', requireRole('teacher', 'admin'), ctrl.createGrade);
gradeRouter.put('/:id', requireRole('teacher', 'admin'), ctrl.updateGrade);
gradeRouter.get(
  '/student/:studentId',
  requireRole('student', 'parent', 'teacher', 'admin'),
  ctrl.getStudentGrades
);

const reportCardRouter = express.Router();
reportCardRouter.use(requireAuth);
reportCardRouter.get(
  '/student/:studentId',
  requireRole('student', 'parent', 'teacher', 'admin'),
  ctrl.getReportCard
);
reportCardRouter.post('/comments', requireRole('teacher', 'admin'), ctrl.saveTermComment);

module.exports = { gradeRouter, reportCardRouter };
