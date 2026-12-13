const {
  AttendanceSession,
  Class,
  Subject,
  Teacher,
  Student,
  CourseAssignment,
} = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { assertStudentAccess } = require('../middleware/rbac');
const { computeStudentAttendance } = require('../services/classroomService');
const { notifyUsers } = require('../services/notificationService');
const { recordAudit } = require('../utils/auditLog');
const { toCsv } = require('../utils/csv');

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

function normalizeDate(input) {
  const d = new Date(input);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

async function getNewSessionRoster(req, res, next) {
  try {
    const { class: classId, subject: subjectId, date } = req.query;
    if (!classId || !subjectId) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'class and subject query parameters are required'));
    }

    const [cls, subject, students] = await Promise.all([
      Class.findById(classId),
      Subject.findById(subjectId),
      Student.find({ class: classId }).populate('user', 'name email avatarUrl').sort({ rollNo: 1 }),
    ]);

    if (!cls || !subject) {
      return next(new AppError(404, 'NOT_FOUND', 'Class or subject not found'));
    }

    const sessionDate = normalizeDate(date || new Date());
    const existing = await AttendanceSession.findOne({
      class: classId,
      subject: subjectId,
      date: sessionDate,
      period: Number(req.query.period || 1),
    });

    return ok(res, {
      class: cls,
      subject,
      date: sessionDate,
      existingSession: existing,
      students,
    });
  } catch (err) {
    return next(err);
  }
}

async function createSession(req, res, next) {
  try {
    const { classId, subjectId, date, period = 1, records } = req.body;
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (!teacher && req.user.role !== 'admin') {
      return next(new AppError(403, 'FORBIDDEN', 'Teacher profile required'));
    }

    if (req.user.role === 'teacher') {
      const assigned = await CourseAssignment.exists({
        teacher: teacher._id,
        subject: subjectId,
        class: classId,
      });
      if (!assigned) {
        return next(new AppError(403, 'FORBIDDEN', 'You are not assigned to this class and subject'));
      }
    }

    const sessionDate = normalizeDate(date);
    const dup = await AttendanceSession.findOne({
      class: classId,
      subject: subjectId,
      date: sessionDate,
      period,
    });
    if (dup) {
      return next(new AppError(409, 'DUPLICATE_SESSION', 'Attendance already submitted for this session'));
    }

    const session = await AttendanceSession.create({
      class: classId,
      subject: subjectId,
      teacher: teacher?._id || req.body.teacherId,
      date: sessionDate,
      period,
      records,
      lockedAt: new Date(Date.now() + EDIT_WINDOW_MS),
    });

    // Notify parents of absent students
    const absentIds = records.filter((r) => r.status === 'absent').map((r) => r.student);
    if (absentIds.length > 0) {
      const [absentStudents, subject] = await Promise.all([
        Student.find({ _id: { $in: absentIds } })
          .populate('user', 'name')
          .populate({ path: 'parents', populate: { path: 'user', select: '_id' } }),
        Subject.findById(subjectId),
      ]);

      for (const st of absentStudents) {
        const parentUserIds = (st.parents || []).map((p) => p.user?._id).filter(Boolean);
        if (parentUserIds.length > 0) {
          await notifyUsers(parentUserIds, {
            type: 'attendance_absent',
            title: 'Absence Alert',
            body: `${st.user?.name || st.rollNo} was marked absent in ${subject?.name || 'class'} on ${sessionDate.toISOString().slice(0, 10)}.`,
            link: '/parent/attendance',
          });
        }
      }
    }

    return ok(res, session, 'Attendance submitted', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateSession(req, res, next) {
  try {
    const session = await AttendanceSession.findById(req.params.id);
    if (!session) return next(new AppError(404, 'NOT_FOUND', 'Attendance session not found'));

    if (req.user.role === 'teacher') {
      const teacher = await Teacher.findOne({ user: req.user._id });
      if (!teacher || String(session.teacher) !== String(teacher._id)) {
        return next(new AppError(403, 'FORBIDDEN', 'Only the recording teacher or Admin can edit'));
      }
      const isLocked = session.lockedAt
        ? Date.now() > new Date(session.lockedAt).getTime()
        : Date.now() - new Date(session.createdAt).getTime() > EDIT_WINDOW_MS;
      if (isLocked) {
        return next(new AppError(403, 'EDIT_WINDOW_EXPIRED', '24-hour edit window expired; contact Admin'));
      }
    }

    const before = session.records.toObject();
    session.records = req.body.records;
    await session.save();

    await recordAudit({
      actor: req.user._id,
      action: 'ATTENDANCE_UPDATED',
      entity: 'AttendanceSession',
      entityId: session._id,
      before,
      after: session.records,
      ip: req.ip,
    });

    return ok(res, session, 'Attendance session updated');
  } catch (err) {
    return next(err);
  }
}

async function getClassHistory(req, res, next) {
  try {
    const { classId } = req.params;
    const { subjectId, format } = req.query;
    const filter = { class: classId };
    if (subjectId) filter.subject = subjectId;

    const sessions = await AttendanceSession.find(filter)
      .populate('subject', 'name code')
      .populate({ path: 'records.student', populate: { path: 'user', select: 'name' } })
      .sort({ date: -1, period: 1 });

    if (format === 'csv') {
      const rows = [];
      for (const s of sessions) {
        for (const r of s.records) {
          rows.push({
            date: new Date(s.date).toISOString().slice(0, 10),
            period: s.period,
            subject: s.subject?.code || '',
            rollNo: r.student?.rollNo || '',
            studentName: r.student?.user?.name || '',
            status: r.status,
            remark: r.remark || '',
          });
        }
      }
      const csv = toCsv(
        [
          { key: 'date', label: 'Date' },
          { key: 'period', label: 'Period' },
          { key: 'subject', label: 'Subject' },
          { key: 'rollNo', label: 'Roll No' },
          { key: 'studentName', label: 'Student' },
          { key: 'status', label: 'Status' },
          { key: 'remark', label: 'Remark' },
        ],
        rows
      );
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance.csv"');
      return res.send(csv);
    }

    return ok(res, sessions);
  } catch (err) {
    return next(err);
  }
}

async function getStudentSummary(req, res, next) {
  try {
    await assertStudentAccess(req.user, req.params.studentId, { allowTeacher: true });
    const summary = await computeStudentAttendance(req.params.studentId);
    return ok(res, summary);
  } catch (err) {
    return next(err);
  }
}

async function getTeacherCourses(req, res, next) {
  try {
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (!teacher) return ok(res, []);
    const assignments = await CourseAssignment.find({ teacher: teacher._id })
      .populate('class', 'name course semester section')
      .populate('subject', 'name code');
    return ok(res, assignments);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getNewSessionRoster,
  createSession,
  updateSession,
  getClassHistory,
  getStudentSummary,
  getTeacherCourses,
};
