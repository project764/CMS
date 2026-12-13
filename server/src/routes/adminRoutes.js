const express = require('express');
const { z } = require('zod');
const adminController = require('../controllers/adminController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/users', adminController.listUsers);
router.post(
  '/users',
  validate(
    z.object({
      name: z.string().min(2),
      email: z.string().email(),
      role: z.enum(['admin', 'teacher', 'student', 'parent', 'librarian', 'accounts']),
      password: z.string().min(8).optional(),
      phone: z.string().optional(),
      rollNo: z.string().optional(),
      classId: z.string().optional(),
      department: z.string().optional(),
      semester: z.coerce.number().optional(),
      admissionYear: z.coerce.number().optional(),
      employeeId: z.string().optional(),
      relation: z.string().optional(),
      mustChangePassword: z.boolean().optional(),
    })
  ),
  adminController.createUser
);
router.patch('/users/:id', adminController.updateUser);
router.post('/users/import', adminController.importUsersCsv);

router.get('/students', adminController.listStudents);
router.get('/teachers', adminController.listTeachers);
router.get('/parents', adminController.listParents);

router.get('/departments', adminController.listDepartments);
router.post(
  '/departments',
  validate(z.object({ name: z.string().min(2), code: z.string().min(2) })),
  adminController.createDepartment
);

router.get('/classes', adminController.listClasses);
router.post(
  '/classes',
  validate(
    z.object({
      name: z.string().min(2),
      course: z.string().min(2),
      semester: z.coerce.number().min(1),
      section: z.string().min(1),
      academicYear: z.string().min(4),
      department: z.string().optional(),
    })
  ),
  adminController.createClass
);

router.get('/subjects', adminController.listSubjects);
router.post(
  '/subjects',
  validate(
    z.object({
      name: z.string().min(2),
      code: z.string().min(2),
      department: z.string().min(1),
      credits: z.coerce.number().optional(),
    })
  ),
  adminController.createSubject
);

router.post(
  '/parent-links',
  validate(z.object({ parentId: z.string().min(1), studentId: z.string().min(1) })),
  adminController.linkParentStudent
);

router.get('/course-assignments', adminController.listCourseAssignments);
router.post(
  '/course-assignments',
  validate(z.object({ teacherId: z.string(), subjectId: z.string(), classId: z.string() })),
  adminController.createCourseAssignment
);

router.post(
  '/timetable',
  validate(
    z.object({
      classId: z.string(),
      subjectId: z.string(),
      teacherId: z.string(),
      dayOfWeek: z.coerce.number().min(0).max(6),
      period: z.coerce.number().min(1).default(1),
      startTime: z.string(),
      endTime: z.string(),
      room: z.string().optional(),
    })
  ),
  adminController.createTimetableEntry
);
router.put(
  '/timetable/:id',
  validate(
    z.object({
      classId: z.string().optional(),
      subjectId: z.string().optional(),
      teacherId: z.string().optional(),
      dayOfWeek: z.coerce.number().min(0).max(6).optional(),
      period: z.coerce.number().min(1).optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
      room: z.string().optional(),
    })
  ),
  adminController.updateTimetableEntry
);
router.delete('/timetable/:id', adminController.deleteTimetableEntry);

router.get('/settings', adminController.getSettings);
router.put('/settings', adminController.updateSettings);
router.get('/audit-logs', adminController.listAuditLogs);

module.exports = router;
