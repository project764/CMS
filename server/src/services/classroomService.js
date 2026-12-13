const env = require('../config/env');
const {
  AttendanceSession,
  CollegeSettings,
  Grade,
  TermResult,
  Student,
} = require('../models');

async function getThreshold() {
  const settings = await CollegeSettings.findOne();
  return settings?.attendanceThreshold ?? env.attendanceThreshold;
}

async function computeStudentAttendance(studentId) {
  const student = await Student.findById(studentId);
  const threshold = await getThreshold();
  if (!student) {
    return { overallPercent: 100, presentCount: 0, totalSessions: 0, belowThreshold: false, threshold, bySubject: [], history: [] };
  }

  const sessions = await AttendanceSession.find({
    class: student.class,
    'records.student': student._id,
  })
    .populate('subject', 'name code')
    .sort({ date: -1, period: 1 });

  let total = 0;
  let attended = 0;
  const subjectMap = new Map();
  const history = [];

  for (const s of sessions) {
    const rec = s.records.find((r) => String(r.student) === String(student._id));
    if (!rec) continue;
    total += 1;
    const isPresent = rec.status === 'present' || rec.status === 'late' || rec.status === 'excused';
    if (isPresent) attended += 1;

    const subId = String(s.subject?._id || s.subject);
    if (!subjectMap.has(subId)) {
      subjectMap.set(subId, {
        subject: s.subject,
        present: 0,
        total: 0,
      });
    }
    const bucket = subjectMap.get(subId);
    bucket.total += 1;
    if (isPresent) bucket.present += 1;

    history.push({
      sessionId: s._id,
      date: s.date,
      period: s.period,
      subject: s.subject,
      status: rec.status,
      remark: rec.remark,
    });
  }

  const overallPercent = total === 0 ? 100 : Math.round((attended / total) * 100);
  const bySubject = Array.from(subjectMap.values()).map((item) => ({
    ...item,
    percent: item.total === 0 ? 100 : Math.round((item.present / item.total) * 100),
  }));

  return {
    overallPercent,
    presentCount: attended,
    totalSessions: total,
    belowThreshold: total > 0 && overallPercent < threshold,
    threshold,
    bySubject,
    history,
  };
}

function resolveLetterGrade(percent, scale) {
  const found = (scale || []).find((band) => percent >= band.minPercent && percent <= band.maxPercent);
  if (found) return found.grade;
  if (percent >= 90) return 'A+';
  if (percent >= 80) return 'A';
  if (percent >= 70) return 'B+';
  if (percent >= 60) return 'B';
  if (percent >= 50) return 'C';
  if (percent >= 40) return 'D';
  return 'F';
}

async function computeReportCard(studentId, term) {
  const settings = await CollegeSettings.findOne();
  const scale = settings?.gradingScale || [];
  const activeTerm = term || settings?.currentTerm || 'Fall 2026';

  const allGrades = await Grade.find({ student: studentId }).populate('subject', 'name code credits');
  const termGrades = allGrades.filter((g) => g.term === activeTerm);

  const termResultDoc = await TermResult.findOne({ student: studentId, term: activeTerm });
  const commentMap = new Map(
    (termResultDoc?.subjectResults || []).map((sr) => [String(sr.subject), sr.teacherComment || ''])
  );

  const bySubj = new Map();
  for (const g of termGrades) {
    const sid = String(g.subject?._id || g.subject);
    if (!bySubj.has(sid)) {
      bySubj.set(sid, {
        subject: g.subject,
        obtained: 0,
        max: 0,
        assessments: [],
      });
    }
    const b = bySubj.get(sid);
    b.obtained += g.marksObtained;
    b.max += g.maxMarks;
    b.assessments.push(g);
  }

  const subjectResults = Array.from(bySubj.values()).map((b) => {
    const total = b.max > 0 ? Math.round((b.obtained / b.max) * 100) : 0;
    return {
      subject: b.subject,
      obtained: b.obtained,
      max: b.max,
      total,
      grade: resolveLetterGrade(total, scale),
      teacherComment: commentMap.get(String(b.subject?._id || b.subject)) || '',
      assessments: b.assessments,
    };
  });

  const overallAverage =
    subjectResults.length > 0
      ? Math.round(subjectResults.reduce((acc, s) => acc + s.total, 0) / subjectResults.length)
      : 0;
  const overallGrade = subjectResults.length > 0 ? resolveLetterGrade(overallAverage, scale) : 'N/A';

  // Compute trend across all terms
  const termMap = new Map();
  for (const g of allGrades) {
    if (!termMap.has(g.term)) termMap.set(g.term, { obtained: 0, max: 0 });
    const t = termMap.get(g.term);
    t.obtained += g.marksObtained;
    t.max += g.maxMarks;
  }
  const trend = Array.from(termMap.entries()).map(([tName, vals]) => ({
    term: tName,
    average: vals.max > 0 ? Math.round((vals.obtained / vals.max) * 100) : 0,
  }));

  return {
    term: activeTerm,
    subjectResults,
    overallAverage,
    overallGrade,
    trend,
  };
}

module.exports = { computeStudentAttendance, computeReportCard, resolveLetterGrade };
