const { Student, Teacher, Parent, CourseAssignment } = require('../models');
const { AppError } = require('../utils/apiResponse');

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action'));
    }
    return next();
  };
}

async function assertStudentAccess(user, studentId, { allowTeacher = true, allowAccounts = false, allowLibrarian = false } = {}) {
  const student = await Student.findById(studentId);
  if (!student) {
    throw new AppError(404, 'NOT_FOUND', 'Student not found');
  }

  if (user.role === 'admin') return student;
  if (allowAccounts && user.role === 'accounts') return student;
  if (allowLibrarian && user.role === 'librarian') return student;

  if (user.role === 'student') {
    if (String(student.user) !== String(user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'You can only access your own records');
    }
    return student;
  }

  if (user.role === 'parent') {
    const parent = await Parent.findOne({ user: user._id });
    if (!parent || !parent.children.some((c) => String(c) === String(student._id))) {
      throw new AppError(403, 'FORBIDDEN', 'Parent is not linked to this student');
    }
    return student;
  }

  if (allowTeacher && user.role === 'teacher') {
    const teacher = await Teacher.findOne({ user: user._id });
    if (!teacher) throw new AppError(403, 'FORBIDDEN', 'Teacher profile not found');
    const assigned = await CourseAssignment.exists({ teacher: teacher._id, class: student.class });
    if (!assigned) {
      throw new AppError(403, 'FORBIDDEN', 'Teacher is not assigned to this student class');
    }
    return student;
  }

  throw new AppError(403, 'FORBIDDEN', 'Access denied');
}

module.exports = { requireRole, assertStudentAccess };
