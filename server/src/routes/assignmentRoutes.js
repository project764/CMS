const express = require('express');
const ctrl = require('../controllers/assignmentController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { upload } = require('../middleware/upload');

const assignmentRouter = express.Router();
assignmentRouter.use(requireAuth);

assignmentRouter.post(
  '/',
  requireRole('teacher', 'admin'),
  upload.array('attachments', 3),
  ctrl.createAssignment
);
assignmentRouter.get('/', requireRole('teacher', 'student', 'parent', 'admin'), ctrl.listAssignments);
assignmentRouter.get('/:id', requireRole('teacher', 'student', 'parent', 'admin'), ctrl.getAssignment);
assignmentRouter.post(
  '/:id/submissions',
  requireRole('student'),
  upload.array('files', 3),
  ctrl.submitAssignment
);
assignmentRouter.get('/:id/submissions', requireRole('teacher', 'admin'), ctrl.listSubmissions);

const submissionRouter = express.Router();
submissionRouter.use(requireAuth);
submissionRouter.patch('/:id/grade', requireRole('teacher', 'admin'), ctrl.gradeSubmission);

module.exports = { assignmentRouter, submissionRouter };
