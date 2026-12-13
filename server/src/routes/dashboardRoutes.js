const express = require('express');
const ctrl = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();
router.use(requireAuth);

router.get('/teacher', requireRole('teacher'), ctrl.teacherDashboard);
router.get('/student', requireRole('student'), ctrl.studentDashboard);
router.get('/parent', requireRole('parent'), ctrl.parentDashboard);

module.exports = router;
