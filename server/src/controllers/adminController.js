const bcrypt = require('bcryptjs');
const env = require('../config/env');
const {
  User,
  Student,
  Teacher,
  Parent,
  Department,
  Class,
  Subject,
  CourseAssignment,
  TimetableEntry,
  CollegeSettings,
  LibrarySettings,
  AuditLog,
} = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { parseCsvText } = require('../utils/csv');
const { recordAudit } = require('../utils/auditLog');
const { ensureInitialInvoiceForStudent } = require('../services/feeService');
const { notifyUsers } = require('../services/notificationService');

async function createUserWithProfile(payload, actorId = null) {
  const passwordHash = await bcrypt.hash(payload.password || 'Welcome@123', env.bcryptRounds);
  const user = await User.create({
    name: payload.name,
    email: payload.email.toLowerCase().trim(),
    passwordHash,
    role: payload.role,
    phone: payload.phone || '',
    isActive: payload.isActive !== undefined ? payload.isActive : true,
    mustChangePassword: payload.mustChangePassword !== undefined ? payload.mustChangePassword : true,
  });

  let profile = null;
  if (payload.role === 'student') {
    profile = await Student.create({
      user: user._id,
      rollNo: payload.rollNo,
      class: payload.classId,
      department: payload.department,
      semester: Number(payload.semester || 1),
      admissionYear: Number(payload.admissionYear || new Date().getFullYear()),
      address: payload.address || '',
    });
    const classDoc = await Class.findByIdAndUpdate(
      payload.classId,
      { $addToSet: { students: profile._id } },
      { new: true }
    );

    const initialInvoice = await ensureInitialInvoiceForStudent({
      student: profile,
      classDoc,
      actorId,
    });

    const accountsUsers = await User.find({ role: 'accounts', isActive: true }).select('_id');
    if (accountsUsers.length > 0) {
      await notifyUsers(
        accountsUsers.map((u) => u._id),
        {
          type: 'student_enrolled',
          title: 'New Student Enrolled',
          body: `${user.name} (${profile.rollNo}) added to ${classDoc?.name || 'class'}.${initialInvoice ? ` Invoice ${initialInvoice.invoiceNo} (INR ${initialInvoice.totalAmount.toLocaleString('en-IN')}) created.` : ' Ready for fee setup.'}`,
          link: '/accounts',
        }
      );
    }
  } else if (payload.role === 'teacher') {
    profile = await Teacher.create({
      user: user._id,
      employeeId: payload.employeeId,
      department: payload.department,
      subjects: payload.subjects || [],
    });
  } else if (payload.role === 'parent') {
    profile = await Parent.create({
      user: user._id,
      relation: payload.relation || 'Guardian',
      children: payload.children || [],
    });
  }

  return { user: user.toSafeJSON(), profile };
}

async function listUsers(req, res, next) {
  try {
    const { role, q, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (q) {
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { email: new RegExp(q, 'i') },
      ];
    }
    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      User.find(filter).select('-passwordHash -refreshTokenHash -resetPasswordTokenHash').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(filter),
    ]);
    return ok(res, users, '', { page: Number(page), limit: Number(limit), total });
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const result = await createUserWithProfile(req.body, req.user._id);
    await recordAudit({
      actor: req.user._id,
      action: 'USER_CREATED',
      entity: 'User',
      entityId: result.user._id,
      after: { email: result.user.email, role: result.user.role },
      ip: req.ip,
    });
    return ok(res, result, 'User created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const { name, phone, isActive, resetPassword } = req.body;
    const user = await User.findById(id);
    if (!user) return next(new AppError(404, 'NOT_FOUND', 'User not found'));

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (isActive !== undefined) user.isActive = isActive;
    if (resetPassword) {
      user.passwordHash = await bcrypt.hash(resetPassword, env.bcryptRounds);
      user.mustChangePassword = true;
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
    }
    await user.save();
    return ok(res, user.toSafeJSON(), 'User updated');
  } catch (err) {
    return next(err);
  }
}

async function importUsersCsv(req, res, next) {
  try {
    const csvText = req.body.csv || (req.file ? req.file.buffer.toString('utf8') : '');
    if (!csvText) return next(new AppError(400, 'VALIDATION_ERROR', 'CSV content required'));

    const rows = parseCsvText(csvText);
    const createdUsers = [];
    const errors = [];

    for (let idx = 0; idx < rows.length; idx += 1) {
      const row = rows[idx];
      try {
        const resItem = await createUserWithProfile(
          {
            ...row,
            mustChangePassword: true,
          },
          req.user._id
        );
        createdUsers.push(resItem.user);
      } catch (err) {
        errors.push({ row: idx + 1, email: row.email, error: err.message });
      }
    }

    return ok(res, { created: createdUsers.length, errors, users: createdUsers }, 'CSV import processed');
  } catch (err) {
    return next(err);
  }
}

async function listDepartments(req, res, next) {
  try {
    const items = await Department.find().sort({ name: 1 });
    return ok(res, items);
  } catch (err) {
    return next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    const item = await Department.create(req.body);
    return ok(res, item, 'Department created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listClasses(req, res, next) {
  try {
    const items = await Class.find().populate('department').sort({ name: 1 });
    return ok(res, items);
  } catch (err) {
    return next(err);
  }
}

async function createClass(req, res, next) {
  try {
    const item = await Class.create(req.body);
    return ok(res, item, 'Class created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function listSubjects(req, res, next) {
  try {
    const items = await Subject.find().populate('department').sort({ code: 1 });
    return ok(res, items);
  } catch (err) {
    return next(err);
  }
}

async function createSubject(req, res, next) {
  try {
    const item = await Subject.create(req.body);
    return ok(res, item, 'Subject created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function linkParentStudent(req, res, next) {
  try {
    const { parentId, studentId } = req.body;
    const [parent, student] = await Promise.all([
      Parent.findById(parentId),
      Student.findById(studentId),
    ]);
    if (!parent || !student) {
      return next(new AppError(404, 'NOT_FOUND', 'Parent or student not found'));
    }

    await Promise.all([
      Parent.findByIdAndUpdate(parentId, { $addToSet: { children: student._id } }),
      Student.findByIdAndUpdate(studentId, { $addToSet: { parents: parent._id } }),
    ]);

    await recordAudit({
      actor: req.user._id,
      action: 'PARENT_STUDENT_LINKED',
      entity: 'Parent',
      entityId: parent._id,
      after: { parentId, studentId },
      ip: req.ip,
    });

    return ok(res, { parentId, studentId }, 'Parent linked to student');
  } catch (err) {
    return next(err);
  }
}

async function listCourseAssignments(req, res, next) {
  try {
    const items = await CourseAssignment.find()
      .populate({ path: 'teacher', populate: { path: 'user', select: 'name email' } })
      .populate('subject')
      .populate('class');
    return ok(res, items);
  } catch (err) {
    return next(err);
  }
}

async function createCourseAssignment(req, res, next) {
  try {
    const { teacherId, subjectId, classId } = req.body;
    const item = await CourseAssignment.create({
      teacher: teacherId,
      subject: subjectId,
      class: classId,
    });
    await Teacher.findByIdAndUpdate(teacherId, { $addToSet: { subjects: subjectId } });
    return ok(res, item, 'Course assignment created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function createTimetableEntry(req, res, next) {
  try {
    const { classId, subjectId, teacherId, dayOfWeek, period, startTime, endTime, room } = req.body;
    const item = await TimetableEntry.create({
      class: classId,
      subject: subjectId,
      teacher: teacherId,
      dayOfWeek,
      period,
      startTime,
      endTime,
      room,
    });
    return ok(res, item, 'Timetable entry created', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateTimetableEntry(req, res, next) {
  try {
    const { classId, subjectId, teacherId, dayOfWeek, period, startTime, endTime, room } = req.body;
    const item = await TimetableEntry.findByIdAndUpdate(
      req.params.id,
      {
        ...(classId && { class: classId }),
        ...(subjectId && { subject: subjectId }),
        ...(teacherId && { teacher: teacherId }),
        ...(dayOfWeek !== undefined && { dayOfWeek }),
        ...(period !== undefined && { period }),
        ...(startTime && { startTime }),
        ...(endTime && { endTime }),
        ...(room !== undefined && { room }),
      },
      { new: true }
    );
    if (!item) return next(new AppError(404, 'NOT_FOUND', 'Timetable entry not found'));
    return ok(res, item, 'Timetable entry updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteTimetableEntry(req, res, next) {
  try {
    await TimetableEntry.findByIdAndDelete(req.params.id);
    return ok(res, {}, 'Timetable entry removed');
  } catch (err) {
    return next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    let settings = await CollegeSettings.findOne();
    if (!settings) settings = await CollegeSettings.create({});
    let libSettings = await LibrarySettings.findOne();
    if (!libSettings) libSettings = await LibrarySettings.create(env.libraryDefaults);
    return ok(res, { college: settings, library: libSettings });
  } catch (err) {
    return next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    let settings = await CollegeSettings.findOne();
    if (!settings) settings = await CollegeSettings.create({});
    Object.assign(settings, req.body);
    await settings.save();
    return ok(res, settings, 'Settings updated');
  } catch (err) {
    return next(err);
  }
}

async function listStudents(req, res, next) {
  try {
    const students = await Student.find()
      .populate('user', 'name email isActive')
      .populate('class', 'name course semester section')
      .populate('department', 'name code')
      .sort({ rollNo: 1 });
    return ok(res, students);
  } catch (err) {
    return next(err);
  }
}

async function listTeachers(req, res, next) {
  try {
    const teachers = await Teacher.find()
      .populate('user', 'name email isActive')
      .populate('department', 'name code')
      .populate('subjects', 'name code');
    return ok(res, teachers);
  } catch (err) {
    return next(err);
  }
}

async function listParents(req, res, next) {
  try {
    const parents = await Parent.find()
      .populate('user', 'name email isActive')
      .populate({ path: 'children', populate: { path: 'user', select: 'name' } });
    return ok(res, parents);
  } catch (err) {
    return next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const logs = await AuditLog.find()
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100);
    return ok(res, logs);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  importUsersCsv,
  listDepartments,
  createDepartment,
  listClasses,
  createClass,
  listSubjects,
  createSubject,
  linkParentStudent,
  listCourseAssignments,
  createCourseAssignment,
  createTimetableEntry,
  updateTimetableEntry,
  deleteTimetableEntry,
  getSettings,
  updateSettings,
  listStudents,
  listTeachers,
  listParents,
  listAuditLogs,
};
