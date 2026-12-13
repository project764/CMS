const { Grade, TermResult, Student } = require('../models');
const { AppError, ok } = require('../utils/apiResponse');
const { assertStudentAccess } = require('../middleware/rbac');
const { computeReportCard } = require('../services/classroomService');
const { notifyUser } = require('../services/notificationService');
const { recordAudit } = require('../utils/auditLog');

async function createGrade(req, res, next) {
  try {
    const payload = Array.isArray(req.body) ? req.body : [req.body];
    const created = [];

    for (const item of payload) {
      const grade = await Grade.create({
        student: item.studentId,
        subject: item.subjectId,
        term: item.term,
        assessmentType: item.assessmentType,
        title: item.title,
        marksObtained: Number(item.marksObtained),
        maxMarks: Number(item.maxMarks),
        enteredBy: req.user._id,
        remarks: item.remarks || '',
      });
      created.push(grade);

      const student = await Student.findById(item.studentId);
      if (student?.user) {
        await notifyUser({
          userId: student.user,
          type: 'grade_posted',
          title: 'New Grade Posted',
          body: `${item.title}: ${item.marksObtained}/${item.maxMarks}`,
          link: '/student/grades',
        });
      }
    }

    return ok(res, Array.isArray(req.body) ? created : created[0], 'Grades saved', undefined, 201);
  } catch (err) {
    return next(err);
  }
}

async function updateGrade(req, res, next) {
  try {
    const grade = await Grade.findById(req.params.id);
    if (!grade) return next(new AppError(404, 'NOT_FOUND', 'Grade not found'));

    const before = {
      marksObtained: grade.marksObtained,
      maxMarks: grade.maxMarks,
      remarks: grade.remarks,
    };

    if (req.body.marksObtained !== undefined) grade.marksObtained = Number(req.body.marksObtained);
    if (req.body.maxMarks !== undefined) grade.maxMarks = Number(req.body.maxMarks);
    if (req.body.remarks !== undefined) grade.remarks = req.body.remarks;
    await grade.save();

    await recordAudit({
      actor: req.user._id,
      action: 'GRADE_UPDATED',
      entity: 'Grade',
      entityId: grade._id,
      before,
      after: {
        marksObtained: grade.marksObtained,
        maxMarks: grade.maxMarks,
        remarks: grade.remarks,
      },
      ip: req.ip,
    });

    return ok(res, grade, 'Grade updated');
  } catch (err) {
    return next(err);
  }
}

async function getStudentGrades(req, res, next) {
  try {
    await assertStudentAccess(req.user, req.params.studentId, { allowTeacher: true });
    const filter = { student: req.params.studentId };
    if (req.query.term) filter.term = req.query.term;
    if (req.query.subjectId) filter.subject = req.query.subjectId;

    const grades = await Grade.find(filter)
      .populate('subject', 'name code')
      .sort({ createdAt: -1 });
    return ok(res, grades);
  } catch (err) {
    return next(err);
  }
}

async function getReportCard(req, res, next) {
  try {
    await assertStudentAccess(req.user, req.params.studentId, { allowTeacher: true });
    const card = await computeReportCard(req.params.studentId, req.query.term);
    return ok(res, card);
  } catch (err) {
    return next(err);
  }
}

async function saveTermComment(req, res, next) {
  try {
    const { studentId, subjectId, term, teacherComment } = req.body;
    let doc = await TermResult.findOne({ student: studentId, term });
    if (!doc) {
      doc = await TermResult.create({ student: studentId, term, subjectResults: [] });
    }
    const existing = doc.subjectResults.find((s) => String(s.subject) === String(subjectId));
    if (existing) {
      existing.teacherComment = teacherComment;
    } else {
      doc.subjectResults.push({ subject: subjectId, teacherComment });
    }
    await doc.save();
    return ok(res, doc, 'Teacher comment saved');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createGrade,
  updateGrade,
  getStudentGrades,
  getReportCard,
  saveTermComment,
};
